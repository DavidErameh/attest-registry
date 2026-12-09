from __future__ import annotations

from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient

from attest_api.db import Base, create_engine_and_sessionmaker
from attest_api.main import create_app
from attest_api.security.ratelimit import limiter
from attest_api.settings import Settings


# A-U8 & A-U10
@pytest.mark.asyncio
async def test_error_format_and_security_headers(tmp_path: Path) -> None:
    db_url = f"sqlite+aiosqlite:///{tmp_path / 'unit.sqlite3'}"
    engine, session_factory = create_engine_and_sessionmaker(db_url)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    cfg = Settings(
        database_url=db_url,
        rpc_url="http://127.0.0.1:8545",
        chain_id=31337,
        registry_address="0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        registry_deploy_block=0,
        jwt_secret="x" * 32,
        cors_allowed_origins="http://localhost:3000",
        siwe_domain="localhost:3000",
    )
    app = create_app(cfg, engine=engine, session_factory=session_factory)
    limiter.reset()

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            r = await client.get("/v1/attestations?hash=bad")
            assert r.status_code == 400
            body = r.json()
            assert body["error"]["code"] == "invalid_hash"
            assert "requestId" in body["error"]
            assert r.headers["X-Request-ID"] == body["error"]["requestId"]
            assert r.headers["X-Content-Type-Options"] == "nosniff"
            assert r.headers["Referrer-Policy"] == "no-referrer"

            r404 = await client.get("/v1/attestations/99999")
            assert r404.status_code == 404
            assert r404.json()["error"]["code"] == "not_found"

            rh = await client.get("/healthz")
            assert rh.status_code == 200
            assert rh.json() == {"status": "ok"}
    finally:
        await engine.dispose()
