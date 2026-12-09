from __future__ import annotations

import asyncio
from pathlib import Path
from unittest.mock import AsyncMock

import pytest

from attest_api.chain.client import with_backoff
from attest_api.db import Base, create_engine_and_sessionmaker
from attest_api.indexer.loop import Indexer
from attest_api.indexer.process import prune_old_block_hashes
from attest_api.models import BlockHash
from attest_api.settings import Settings


@pytest.mark.asyncio
async def test_with_backoff_retries_then_succeeds() -> None:
    calls = 0

    async def flaky() -> str:
        nonlocal calls
        calls += 1
        if calls < 2:
            raise RuntimeError("transient")
        return "ok"

    assert await with_backoff(flaky, base_delay=0.001, max_delay=0.01) == "ok"
    assert calls == 2


@pytest.mark.asyncio
async def test_indexer_run_forever_handles_error_and_stops(tmp_path: Path) -> None:
    db_url = f"sqlite+aiosqlite:///{tmp_path / 'loop.sqlite3'}"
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
        indexer_poll_seconds=0.01,
    )
    idx = Indexer(cfg, session_factory)
    stop = asyncio.Event()
    calls = 0

    async def fake_step() -> bool:
        nonlocal calls
        calls += 1
        if calls == 1:
            raise RuntimeError("rpc glitch")
        stop.set()
        return False

    idx.step = AsyncMock(side_effect=fake_step)  # type: ignore[method-assign]
    await idx.run_forever(stop_event=stop)
    assert calls == 2

    # Also test prune_old_block_hashes
    async with session_factory() as session:
        for b in range(1, 10):
            session.add(BlockHash(chain_id=31337, block_number=b, block_hash=f"0x{b:064x}"))
        await session.commit()
        await prune_old_block_hashes(session, 31337, keep_last=5)
        await session.commit()

    await engine.dispose()
