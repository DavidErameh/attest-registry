from __future__ import annotations

import time

from fastapi import APIRouter, Request
from sqlalchemy import func, select

from attest_api.models import AttestationRow, ChainState, IssuerRow
from attest_api.schemas import StatsOut
from attest_api.security.ratelimit import limiter

router = APIRouter(prefix="/v1", tags=["stats"])


@router.get("/stats", response_model=StatsOut)
@limiter.limit("120/minute")
async def get_stats(request: Request) -> StatsOut:
    now = time.monotonic()
    cached: tuple[float, StatsOut] | None = getattr(request.app.state, "stats_cache", None)
    if cached is not None and (now - cached[0]) < 30.0:
        return cached[1]

    settings = request.app.state.settings
    session_factory = request.app.state.session_factory

    async with session_factory() as session:
        att_count = int(
            (
                await session.execute(
                    select(func.count(AttestationRow.id)).where(
                        AttestationRow.chain_id == settings.chain_id
                    )
                )
            ).scalar_one()
            or 0
        )
        iss_count = int(
            (
                await session.execute(
                    select(func.count(IssuerRow.address)).where(
                        IssuerRow.chain_id == settings.chain_id
                    )
                )
            ).scalar_one()
            or 0
        )
        ver_count = int(
            (
                await session.execute(
                    select(func.count(IssuerRow.address)).where(
                        IssuerRow.chain_id == settings.chain_id,
                        IssuerRow.verified.is_(True),
                    )
                )
            ).scalar_one()
            or 0
        )
        state = await session.get(ChainState, settings.chain_id)
        last_block = state.last_processed_block if state is not None else 0

    out = StatsOut(
        attestations=att_count,
        issuers=iss_count,
        verifiedIssuers=ver_count,
        lastProcessedBlock=last_block,
    )
    request.app.state.stats_cache = (now, out)
    return out
