from __future__ import annotations

import json
import os
import socket
import subprocess
import time
from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import httpx
import pytest
import pytest_asyncio
from eth_account import Account
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker
from web3 import Web3

from attest_api.db import Base, create_engine_and_sessionmaker
from attest_api.main import create_app
from attest_api.settings import Settings

ANVIL_PK = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
ANVIL_ADDR = Account.from_key(ANVIL_PK).address


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def _anvil_exe() -> str:
    win_path = Path.home() / ".foundry" / "bin" / "anvil.exe"
    if win_path.exists():
        return str(win_path)
    return "anvil"


@pytest.fixture(scope="session")
def anvil_rpc() -> Iterator[str]:
    port = _free_port()
    proc = subprocess.Popen(
        [_anvil_exe(), "--port", str(port), "--chain-id", "31337"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    url = f"http://127.0.0.1:{port}"
    w3 = Web3(Web3.HTTPProvider(url))
    for _ in range(50):
        try:
            if w3.is_connected():
                break
        except Exception:  # noqa: BLE001, S110
            pass
        time.sleep(0.1)
    else:
        proc.terminate()
        raise RuntimeError("Anvil failed to start")

    try:
        yield url
    finally:
        proc.terminate()
        proc.wait(timeout=5)


@pytest.fixture(scope="session")
def deployed_registry(anvil_rpc: str) -> tuple[str, int]:
    root = Path(__file__).resolve().parents[3]
    artifact = json.loads(
        (root / "contracts" / "out" / "AttestationRegistry.sol" / "AttestationRegistry.json").read_text(
            encoding="utf-8"
        )
    )
    w3 = Web3(Web3.HTTPProvider(anvil_rpc))
    contract = w3.eth.contract(abi=artifact["abi"], bytecode=artifact["bytecode"]["object"])
    tx = contract.constructor(ANVIL_ADDR).build_transaction(
        {
            "from": ANVIL_ADDR,
            "nonce": w3.eth.get_transaction_count(ANVIL_ADDR),
            "gasPrice": w3.eth.gas_price,
        }
    )
    signed = w3.eth.account.sign_transaction(tx, ANVIL_PK)
    tx_hash = w3.eth.send_raw_transaction(signed.raw_transaction)
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash)
    return str(receipt["contractAddress"]), int(receipt["blockNumber"])


@pytest_asyncio.fixture
async def db_engine(tmp_path: Path) -> AsyncIterator[tuple[AsyncEngine, async_sessionmaker[AsyncSession], str]]:
    db_url = os.environ.get("DATABASE_URL") or f"sqlite+aiosqlite:///{tmp_path / 'test.sqlite3'}"
    engine, session_factory = create_engine_and_sessionmaker(db_url)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    try:
        yield engine, session_factory, db_url
    finally:
        await engine.dispose()


@pytest.fixture
def make_settings(anvil_rpc: str, deployed_registry: tuple[str, int]) -> Settings:
    addr, block = deployed_registry
    return Settings(
        database_url="sqlite+aiosqlite:///:memory:",
        rpc_url=anvil_rpc,
        chain_id=31337,
        registry_address=addr,
        registry_deploy_block=block,
        jwt_secret="x" * 32,
        cors_allowed_origins="http://localhost:3000",
        siwe_domain="localhost:3000",
        confirmations=0,
        indexer_batch_blocks=2000,
        indexer_poll_seconds=0.1,
        run_indexer=False,
    )


@pytest_asyncio.fixture
async def api_client(
    make_settings: Settings,
    db_engine: tuple[AsyncEngine, async_sessionmaker[AsyncSession], str],
) -> AsyncIterator[tuple[AsyncClient, Settings, async_sessionmaker[AsyncSession]]]:
    engine, session_factory, db_url = db_engine
    cfg = make_settings.model_copy(update={"database_url": db_url})
    app = create_app(cfg, engine=engine, session_factory=session_factory)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client, cfg, session_factory
    assert isinstance(httpx.AsyncClient, type)
