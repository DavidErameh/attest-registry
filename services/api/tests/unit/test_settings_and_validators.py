from __future__ import annotations

from datetime import UTC, datetime

import pytest
from multiformats import CID
from pydantic import ValidationError

from attest_api.chain.decode import decode_cid_bytes
from attest_api.schemas import derive_status, normalize_address, normalize_hash
from attest_api.settings import Settings

VALID_ADDR = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"


# A-U1
def test_settings_rejects_short_jwt_and_bad_checksum() -> None:
    base = {
        "database_url": "sqlite+aiosqlite:///:memory:",
        "rpc_url": "http://127.0.0.1:8545",
        "chain_id": 31337,
        "registry_address": VALID_ADDR,
        "registry_deploy_block": 0,
        "jwt_secret": "a" * 32,
        "cors_allowed_origins": "http://localhost:3000",
        "siwe_domain": "localhost:3000",
    }
    assert Settings(**base).registry_address == VALID_ADDR  # type: ignore[arg-type]

    with pytest.raises(ValidationError):
        Settings(**{**base, "jwt_secret": "short"})  # type: ignore[arg-type]

    with pytest.raises(ValidationError):
        Settings(**{**base, "registry_address": VALID_ADDR.lower()})  # type: ignore[arg-type]

    with pytest.raises(ValidationError):
        Settings(**{**base, "cors_allowed_origins": "*"})  # type: ignore[arg-type]


# A-U2
def test_derive_status_truth_table() -> None:
    now = datetime.now(tz=UTC)
    assert derive_status(None, None) == "active"
    assert derive_status(None, 2) == "superseded"
    assert derive_status(now, None) == "revoked"
    assert derive_status(now, 2) == "revoked"


# A-U3
def test_validators_hash_and_address() -> None:
    h = "0x" + "AB" * 32
    assert normalize_hash(h) == h.lower()
    with pytest.raises(ValueError):
        normalize_hash("0x1234")
    with pytest.raises(ValueError):
        normalize_hash("0x" + "zz" * 32)

    assert normalize_address(VALID_ADDR) == VALID_ADDR.lower()
    assert normalize_address(VALID_ADDR.lower()) == VALID_ADDR.lower()
    with pytest.raises(ValueError):
        normalize_address("not-an-address")


# A-U4
def test_decode_cid_bytes() -> None:
    assert decode_cid_bytes(b"") is None
    assert decode_cid_bytes(b"\x01\x02") is None

    cid_v1 = CID.decode("bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi")
    assert decode_cid_bytes(bytes(cid_v1)) == str(cid_v1)

    cid_v0 = CID.decode("QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG")
    assert decode_cid_bytes(bytes(cid_v0)) == str(cid_v0)
