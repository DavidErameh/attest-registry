from __future__ import annotations

import asyncio
import contextlib
from typing import Any, cast

import structlog
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from web3 import AsyncWeb3, Web3
from web3.types import BlockIdentifier, FilterParams

from attest_api.chain.abi import load_abi
from attest_api.chain.client import create_async_web3
from attest_api.chain.decode import EventDecoder
from attest_api.db import create_engine_and_sessionmaker
from attest_api.indexer.process import apply_event, prune_old_block_hashes
from attest_api.indexer.reorg import find_common_ancestor, rollback_to_ancestor
from attest_api.models import BlockHash, ChainState
from attest_api.settings import Settings

log = structlog.get_logger(__name__)


class Indexer:
    def __init__(
        self,
        settings: Settings,
        session_factory: async_sessionmaker[AsyncSession],
        w3: AsyncWeb3[Any] | None = None,
    ) -> None:
        self.settings = settings
        self.session_factory = session_factory
        self.w3 = w3 or create_async_web3(settings.rpc_url)
        self.decoder = EventDecoder(self.w3, load_abi(), settings.registry_address)
        self.last_head_block: int | None = None

    async def step(self) -> bool:
        """Processes at most one batch. Returns True if blocks were processed or rolled back."""
        head = int(await self.w3.eth.block_number)
        self.last_head_block = head
        safe = head - self.settings.confirmations

        async with self.session_factory() as session:
            state = await session.get(ChainState, self.settings.chain_id)
            if state is None:
                start = max(0, self.settings.registry_deploy_block - 1)
                state = ChainState(
                    chain_id=self.settings.chain_id,
                    last_processed_block=start,
                    last_processed_hash="",
                )
                session.add(state)
                await session.commit()

            if state.last_processed_block >= safe:
                return False

            if state.last_processed_hash:
                blk = await self.w3.eth.get_block(state.last_processed_block)
                chain_hash = str(Web3.to_hex(blk["hash"])).lower()
                if chain_hash != state.last_processed_hash.lower():
                    ancestor_block, ancestor_hash = await find_common_ancestor(
                        session,
                        self.w3,
                        self.settings.chain_id,
                        self.settings.registry_deploy_block,
                    )
                    log.warning(
                        "reorg_detected",
                        last_block=state.last_processed_block,
                        ancestor_block=ancestor_block,
                    )
                    await rollback_to_ancestor(
                        session, self.settings.chain_id, ancestor_block, ancestor_hash
                    )
                    await session.commit()
                    return True

            from_block = state.last_processed_block + 1
            to_block = min(from_block + self.settings.indexer_batch_blocks - 1, safe)
            if to_block < from_block:
                return False

            filter_params: FilterParams = {
                "address": self.w3.to_checksum_address(self.settings.registry_address),
                "fromBlock": cast(BlockIdentifier, from_block),
                "toBlock": cast(BlockIdentifier, to_block),
            }
            logs = await self.w3.eth.get_logs(filter_params)
            sorted_logs = sorted(logs, key=lambda x: (int(x["blockNumber"]), int(x["logIndex"])))

            for raw_log in sorted_logs:
                ev = self.decoder.decode_log(raw_log)
                if ev is not None:
                    await apply_event(session, self.settings.chain_id, ev)

            to_hash = ""
            for bnum in range(from_block, to_block + 1):
                blk = await self.w3.eth.get_block(bnum)
                bhash = str(Web3.to_hex(blk["hash"])).lower()
                to_hash = bhash
                existing_bh = await session.get(BlockHash, (self.settings.chain_id, bnum))
                if existing_bh is None:
                    session.add(
                        BlockHash(
                            chain_id=self.settings.chain_id,
                            block_number=bnum,
                            block_hash=bhash,
                        )
                    )
                else:
                    existing_bh.block_hash = bhash

            await prune_old_block_hashes(session, self.settings.chain_id, keep_last=128)
            state.last_processed_block = to_block
            state.last_processed_hash = to_hash
            await session.commit()
            log.info(
                "indexed_batch",
                from_block=from_block,
                to_block=to_block,
                logs=len(sorted_logs),
            )
            return True

    async def run_forever(self, stop_event: asyncio.Event | None = None) -> None:
        delay = 1.0
        while stop_event is None or not stop_event.is_set():
            try:
                did_work = await self.step()
                delay = 1.0
                if not did_work:
                    await _sleep_or_stop(self.settings.indexer_poll_seconds, stop_event)
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001
                log.error("indexer_error", error=str(exc), backoff=delay)
                await _sleep_or_stop(delay, stop_event)
                delay = min(delay * 2, 60.0)


async def _sleep_or_stop(seconds: float, stop_event: asyncio.Event | None) -> None:
    if stop_event is None:
        await asyncio.sleep(seconds)
        return
    with contextlib.suppress(TimeoutError):
        await asyncio.wait_for(stop_event.wait(), timeout=seconds)


async def _cli_main() -> None:
    settings = Settings()  # type: ignore[call-arg]
    engine, session_factory = create_engine_and_sessionmaker(settings.database_url)
    indexer = Indexer(settings, session_factory)
    try:
        await indexer.run_forever()
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(_cli_main())
