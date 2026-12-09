from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from attest_api.chain.decode import (
    DecodedAttested,
    DecodedEvent,
    DecodedIssuerVerificationSet,
    DecodedProfileSet,
    DecodedRevoked,
)
from attest_api.models import AttestationRow, IssuerRow


async def apply_event(session: AsyncSession, chain_id: int, ev: DecodedEvent) -> None:
    if isinstance(ev, DecodedAttested):
        existing = await session.get(AttestationRow, (chain_id, ev.id))
        if existing is None:
            row = AttestationRow(
                chain_id=chain_id,
                id=ev.id,
                issuer=ev.issuer,
                content_hash=ev.content_hash,
                cid_hex=ev.cid_hex,
                cid=ev.cid,
                supersedes=ev.supersedes,
                superseded_by=None,
                created_ts=datetime.fromtimestamp(ev.timestamp, tz=UTC),
                created_block=ev.block_number,
                tx_hash=ev.tx_hash,
                log_index=ev.log_index,
            )
            session.add(row)
        if ev.supersedes is not None:
            await session.execute(
                update(AttestationRow)
                .where(AttestationRow.chain_id == chain_id, AttestationRow.id == ev.supersedes)
                .values(superseded_by=ev.id)
            )
        # Ensure issuer row exists
        issuer_row = await session.get(IssuerRow, (chain_id, ev.issuer))
        if issuer_row is None:
            session.add(
                IssuerRow(
                    chain_id=chain_id,
                    address=ev.issuer,
                    name="",
                    url="",
                    verified=False,
                    updated_block=ev.block_number,
                )
            )
        return

    if isinstance(ev, DecodedRevoked):
        await session.execute(
            update(AttestationRow)
            .where(AttestationRow.chain_id == chain_id, AttestationRow.id == ev.id)
            .values(
                revoked_ts=datetime.fromtimestamp(ev.timestamp, tz=UTC),
                revoke_reason_cid=ev.reason_cid,
                revoked_block=ev.block_number,
            )
        )
        return

    if isinstance(ev, DecodedProfileSet):
        issuer_row = await session.get(IssuerRow, (chain_id, ev.issuer))
        if issuer_row is None:
            session.add(
                IssuerRow(
                    chain_id=chain_id,
                    address=ev.issuer,
                    name=ev.name,
                    url=ev.url,
                    verified=False,
                    updated_block=ev.block_number,
                )
            )
        else:
            issuer_row.name = ev.name
            issuer_row.url = ev.url
            issuer_row.updated_block = ev.block_number
        return

    if isinstance(ev, DecodedIssuerVerificationSet):
        issuer_row = await session.get(IssuerRow, (chain_id, ev.issuer))
        if issuer_row is None:
            session.add(
                IssuerRow(
                    chain_id=chain_id,
                    address=ev.issuer,
                    name="",
                    url="",
                    verified=ev.verified,
                    updated_block=ev.block_number,
                )
            )
        else:
            issuer_row.verified = ev.verified
            issuer_row.updated_block = ev.block_number


async def prune_old_block_hashes(
    session: AsyncSession, chain_id: int, keep_last: int = 128
) -> None:
    from sqlalchemy import delete

    from attest_api.models import BlockHash

    stmt = (
        select(BlockHash.block_number)
        .where(BlockHash.chain_id == chain_id)
        .order_by(BlockHash.block_number.desc())
        .offset(keep_last)
    )
    old_nums = list((await session.execute(stmt)).scalars().all())
    if old_nums:
        await session.execute(
            delete(BlockHash).where(
                BlockHash.chain_id == chain_id,
                BlockHash.block_number.in_(old_nums),
            )
        )
