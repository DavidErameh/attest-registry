from __future__ import annotations

from typing import Any

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from web3 import AsyncWeb3, Web3

from attest_api.models import AttestationRow, BlockHash, ChainState, IssuerRow


async def find_common_ancestor(
    session: AsyncSession,
    w3: AsyncWeb3[Any],
    chain_id: int,
    deploy_block: int,
) -> tuple[int, str]:
    stmt = (
        select(BlockHash)
        .where(BlockHash.chain_id == chain_id)
        .order_by(BlockHash.block_number.desc())
    )
    rows = list((await session.execute(stmt)).scalars().all())
    for row in rows:
        blk = await w3.eth.get_block(row.block_number)
        chain_hash = str(Web3.to_hex(blk["hash"])).lower()
        if chain_hash == row.block_hash.lower():
            return row.block_number, row.block_hash

    fallback_block = max(0, deploy_block - 1)
    if fallback_block == 0:
        blk0 = await w3.eth.get_block(0)
        return 0, str(Web3.to_hex(blk0["hash"])).lower()
    blk = await w3.eth.get_block(fallback_block)
    return fallback_block, str(Web3.to_hex(blk["hash"])).lower()


async def rollback_to_ancestor(
    session: AsyncSession,
    chain_id: int,
    ancestor_block: int,
    ancestor_hash: str,
) -> None:
    deleted_ids = list(
        (
            await session.execute(
                select(AttestationRow.id).where(
                    AttestationRow.chain_id == chain_id,
                    AttestationRow.created_block > ancestor_block,
                )
            )
        )
        .scalars()
        .all()
    )

    if deleted_ids:
        await session.execute(
            update(AttestationRow)
            .where(
                AttestationRow.chain_id == chain_id,
                AttestationRow.superseded_by.in_(deleted_ids),
            )
            .values(superseded_by=None)
        )

    await session.execute(
        delete(AttestationRow).where(
            AttestationRow.chain_id == chain_id,
            AttestationRow.created_block > ancestor_block,
        )
    )

    await session.execute(
        update(AttestationRow)
        .where(
            AttestationRow.chain_id == chain_id,
            AttestationRow.revoked_block > ancestor_block,
        )
        .values(revoked_ts=None, revoke_reason_cid=None, revoked_block=None)
    )

    await session.execute(
        delete(IssuerRow).where(
            IssuerRow.chain_id == chain_id,
            IssuerRow.updated_block > ancestor_block,
        )
    )

    await session.execute(
        delete(BlockHash).where(
            BlockHash.chain_id == chain_id,
            BlockHash.block_number > ancestor_block,
        )
    )

    state = await session.get(ChainState, chain_id)
    if state is not None:
        state.last_processed_block = ancestor_block
        state.last_processed_hash = ancestor_hash
