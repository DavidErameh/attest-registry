from __future__ import annotations

import hashlib
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import jwt
import pytest
import respx
from eth_account import Account
from eth_account.messages import encode_defunct
from httpx import ASGITransport, AsyncClient

from attest_api.db import Base, create_engine_and_sessionmaker
from attest_api.main import create_app
from attest_api.security.ratelimit import limiter
from attest_api.settings import Settings

PK = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
ADDR = Account.from_key(PK).address


def _sign_siwe(
    nonce: str,
    *,
    domain: str = "localhost:3000",
    chain_id: int = 31337,
    issued_at: datetime | None = None,
    expiration_time: datetime | None = None,
) -> tuple[str, str]:
    now = issued_at or datetime.now(tz=UTC)
    lines = [
        f"{domain} wants you to sign in with your Ethereum account:",
        ADDR,
        "",
        "Sign in to Attest Registry",
        "",
        "URI: http://localhost:3000",
        "Version: 1",
        f"Chain ID: {chain_id}",
        f"Nonce: {nonce}",
        f"Issued At: {now.isoformat().replace('+00:00', 'Z')}",
    ]
    if expiration_time is not None:
        lines.append(f"Expiration Time: {expiration_time.isoformat().replace('+00:00', 'Z')}")
    text = "\n".join(lines)
    sig = Account.sign_message(encode_defunct(text=text), private_key=PK).signature.hex()
    return text, "0x" + sig if not sig.startswith("0x") else sig


@pytest.mark.asyncio
async def test_siwe_auth_and_pin_proxy(tmp_path: Path) -> None:
    db_url = f"sqlite+aiosqlite:///{tmp_path / 'auth_pin.sqlite3'}"
    engine, session_factory = create_engine_and_sessionmaker(db_url)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    cfg = Settings(
        database_url=db_url,
        rpc_url="http://127.0.0.1:8545",
        chain_id=31337,
        registry_address="0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        registry_deploy_block=0,
        jwt_secret="s" * 32,
        cors_allowed_origins="http://localhost:3000",
        siwe_domain="localhost:3000",
        pinata_jwt="pinata-secret-jwt",
        pinata_base_url="https://pinata.mock",
        pin_max_bytes=16,
        pin_daily_bytes_per_address=20,
    )
    app = create_app(cfg, engine=engine, session_factory=session_factory)
    limiter.reset()

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            # A-U5: valid nonce -> verify
            n1 = (await client.post("/v1/auth/nonce")).json()["nonce"]
            msg, sig = _sign_siwe(n1)
            r_ok = await client.post("/v1/auth/verify", json={"message": msg, "signature": sig})
            assert r_ok.status_code == 200
            token = r_ok.json()["token"]
            assert r_ok.headers.get("Cache-Control") == "no-store"

            # Reused nonce rejected
            r_reuse = await client.post("/v1/auth/verify", json={"message": msg, "signature": sig})
            assert r_reuse.status_code == 401

            # Wrong domain / chainId / stale issuedAt / expired
            n2 = (await client.post("/v1/auth/nonce")).json()["nonce"]
            m_dom, s_dom = _sign_siwe(n2, domain="evil.example")
            assert (
                await client.post("/v1/auth/verify", json={"message": m_dom, "signature": s_dom})
            ).status_code == 401

            m_ch, s_ch = _sign_siwe(n2, chain_id=1)
            assert (
                await client.post("/v1/auth/verify", json={"message": m_ch, "signature": s_ch})
            ).status_code == 401

            m_old, s_old = _sign_siwe(n2, issued_at=datetime.now(tz=UTC) - timedelta(minutes=10))
            assert (
                await client.post("/v1/auth/verify", json={"message": m_old, "signature": s_old})
            ).status_code == 401

            # A-U6: bad audience JWT rejected
            bad_aud = jwt.encode(
                {"sub": ADDR, "aud": "wrong", "exp": int((datetime.now(tz=UTC) + timedelta(minutes=5)).timestamp())},
                cfg.jwt_secret,
                algorithm="HS256",
            )
            assert (
                await client.post(
                    "/v1/pin",
                    headers={"Authorization": f"Bearer {bad_aud}"},
                    files={"file": ("a.txt", b"hi", "text/plain")},
                )
            ).status_code == 401

            # A-U9: empty file, wrong content-type, oversize, Pinata 500
            auth_hdr = {"Authorization": f"Bearer {token}"}
            assert (
                await client.post(
                    "/v1/pin",
                    headers=auth_hdr,
                    files={"file": ("e.txt", b"", "text/plain")},
                )
            ).status_code == 400

            assert (
                await client.post(
                    "/v1/pin",
                    headers=auth_hdr,
                    files={"file": ("x.html", b"<b>hi</b>", "text/html")},
                )
            ).status_code == 415

            assert (
                await client.post(
                    "/v1/pin",
                    headers=auth_hdr,
                    files={"file": ("big.txt", b"x" * 17, "text/plain")},
                )
            ).status_code == 413

            with respx.mock(assert_all_called=True) as mock:
                mock.post("https://pinata.mock/pinning/pinFileToIPFS").mock(
                    return_value=httpx.Response(500, text="internal secret upstream trace")
                )
                r_502 = await client.post(
                    "/v1/pin",
                    headers=auth_hdr,
                    files={"file": ("ok.txt", b"hello", "text/plain")},
                )
                assert r_502.status_code == 502
                assert "secret upstream" not in r_502.text

            # A-I11 & A-U7: success + quota exhaustion
            with respx.mock(assert_all_called=True) as mock:
                mock.post("https://pinata.mock/pinning/pinFileToIPFS").mock(
                    return_value=httpx.Response(
                        200,
                        json={"IpfsHash": "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi"},
                    )
                )
                payload = b"123456789012345"  # 15 bytes (5 already used above -> 20 == daily limit)
                r_pin = await client.post(
                    "/v1/pin",
                    headers=auth_hdr,
                    files={"file": ("ok.txt", payload, "text/plain")},
                )
                assert r_pin.status_code == 201
                assert r_pin.json()["sha256"] == "0x" + hashlib.sha256(payload).hexdigest()

            # +1 byte exceeds 20-byte daily quota
            r_quota = await client.post(
                "/v1/pin",
                headers=auth_hdr,
                files={"file": ("over.txt", b"1", "text/plain")},
            )
            assert r_quota.status_code == 429
            assert r_quota.json()["error"]["code"] == "quota_exceeded"
    finally:
        await engine.dispose()
