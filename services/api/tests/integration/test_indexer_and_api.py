from __future__ import annotations

import hashlib
from typing import Any

import pytest
from httpx import AsyncClient
from multiformats import CID
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from web3 import Web3

from attest_api.chain.abi import load_abi
from attest_api.indexer.loop import Indexer
from attest_api.models import ChainState
from attest_api.settings import Settings
from tests.conftest import ANVIL_ADDR, ANVIL_PK


def _tx(w3: Web3, fn_call: Any) -> dict[str, Any]:
    tx = fn_call.build_transaction(
        {
            "from": ANVIL_ADDR,
            "nonce": w3.eth.get_transaction_count(ANVIL_ADDR),
            "gasPrice": w3.eth.gas_price,
        }
    )
    signed = w3.eth.account.sign_transaction(tx, ANVIL_PK)
    tx_hash = w3.eth.send_raw_transaction(signed.raw_transaction)
    return dict(w3.eth.wait_for_transaction_receipt(tx_hash))


def _hash(label: str) -> bytes:
    return hashlib.sha256(label.encode()).digest()


# A-I1 .. A-I10, A-I12, A-I13
@pytest.mark.asyncio
async def test_indexer_and_api_end_to_end(
    api_client: tuple[AsyncClient, Settings, async_sessionmaker[AsyncSession]],
) -> None:
    client, cfg, session_factory = api_client
    w3 = Web3(Web3.HTTPProvider(cfg.rpc_url))
    contract = w3.eth.contract(address=cfg.registry_address, abi=load_abi())

    cid_str = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi"
    cid_bytes = bytes(CID.decode(cid_str))

    # A-I8: Take snapshot before issuing A for reorg test
    snap_id = w3.provider.make_request("evm_snapshot", [])["result"]  # type: ignore[arg-type]

    h_reorg = _hash("reorg-A")
    _tx(w3, contract.functions.attest(h_reorg, cid_bytes, 0))
    idx = Indexer(cfg, session_factory)
    while await idx.step():
        pass

    r_reorg = await client.get(f"/v1/hashes/0x{h_reorg.hex()}")
    assert r_reorg.status_code == 200
    assert len(r_reorg.json()["items"]) == 1

    # Revert chain (simulate reorg) and attest B instead
    assert w3.provider.make_request("evm_revert", [snap_id])["result"] is True  # type: ignore[arg-type]
    w3.provider.make_request("evm_mine", [])  # type: ignore[arg-type]
    h_b = _hash("reorg-B")
    _tx(w3, contract.functions.attest(h_b, cid_bytes, 0))
    while await idx.step():
        pass

    assert (await client.get(f"/v1/hashes/0x{h_reorg.hex()}")).json()["items"] == []
    items_b = (await client.get(f"/v1/hashes/0x{h_b.hex()}")).json()["items"]
    assert len(items_b) == 1
    id_b = int(items_b[0]["id"])

    # A-I1 & A-I4: Profile + VerifiedIssuer + GetAttestation
    _tx(w3, contract.functions.setProfile("Acme Univ", "https://acme.edu"))
    _tx(w3, contract.functions.setVerifiedIssuer(ANVIL_ADDR, True))
    while await idx.step():
        pass

    r_att = await client.get(f"/v1/attestations/{id_b}")
    assert r_att.status_code == 200
    data = r_att.json()
    assert data["cid"] == cid_str
    assert data["status"] == "active"
    assert data["issuerProfile"] == {"name": "Acme Univ", "url": "https://acme.edu", "verified": True}

    # A-I3: Supersede
    h_v2 = _hash("v2")
    _tx(w3, contract.functions.attest(h_v2, b"", id_b))
    while await idx.step():
        pass

    r_sup = await client.get("/v1/attestations?status=superseded")
    assert r_sup.status_code == 200
    sup_items = r_sup.json()["items"]
    assert any(item["id"] == str(id_b) and item["supersededBy"] is not None for item in sup_items)

    # A-I2: Revoke
    _tx(w3, contract.functions.revoke(id_b, cid_bytes))
    while await idx.step():
        pass
    r_rev = await client.get(f"/v1/attestations/{id_b}")
    assert r_rev.json()["status"] == "revoked"
    assert r_rev.json()["revokeReasonCid"] == cid_str

    # A-I5: Idempotency (replay same range)
    async with session_factory() as session:
        st = await session.get(ChainState, cfg.chain_id)
        assert st is not None
        st.last_processed_block = max(0, cfg.registry_deploy_block - 1)
        st.last_processed_hash = ""
        await session.commit()
    while await idx.step():
        pass

    # A-I9: Pagination with beforeId
    for k in range(4):
        _tx(w3, contract.functions.attest(_hash(f"page-{k}"), b"", 0))
    while await idx.step():
        pass
    p1 = (await client.get("/v1/attestations?limit=2")).json()
    p2 = (await client.get(f"/v1/attestations?limit=2&beforeId={p1['nextBeforeId']}")).json()
    ids1 = [int(x["id"]) for x in p1["items"]]
    ids2 = [int(x["id"]) for x in p2["items"]]
    assert len(ids1) == 2 and len(ids2) == 2
    assert min(ids1) > max(ids2)

    # A-I4 issuer totals & stats
    r_iss = await client.get(f"/v1/issuers/{ANVIL_ADDR}")
    assert r_iss.status_code == 200
    assert r_iss.json()["verified"] is True
    assert r_iss.json()["totals"]["revoked"] >= 1

    r_stats = await client.get("/v1/stats")
    assert r_stats.status_code == 200
    assert r_stats.json()["attestations"] >= 5

    # A-I7 & A-I13: Confirmations + small batch backfill
    cfg_conf = cfg.model_copy(update={"confirmations": 5, "indexer_batch_blocks": 2})
    idx_conf = Indexer(cfg_conf, session_factory)
    h_conf = _hash("confirmations-test")
    _tx(w3, contract.functions.attest(h_conf, b"", 0))
    # Not enough confirmations yet
    await idx_conf.step()
    assert (await client.get(f"/v1/hashes/0x{h_conf.hex()}")).json()["items"] == []
    # Mine 5 blocks
    for _ in range(5):
        w3.provider.make_request("evm_mine", [])  # type: ignore[arg-type]
    while await idx_conf.step():
        pass
    assert len((await client.get(f"/v1/hashes/0x{h_conf.hex()}")).json()["items"]) == 1

    # A-I10: /readyz
    r_ready = await client.get("/readyz")
    assert r_ready.status_code == 200
    assert r_ready.json()["status"] == "ready"

    # A-I12: CORS
    r_cors_ok = await client.get("/healthz", headers={"Origin": "http://localhost:3000"})
    assert r_cors_ok.headers.get("access-control-allow-origin") == "http://localhost:3000"
    r_cors_bad = await client.get("/healthz", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in r_cors_bad.headers
