from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text

from attest_api.models import ChainState

router = APIRouter(tags=["health"])


@router.get("/healthz")
async def healthz() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/readyz")
async def readyz(request: Request) -> JSONResponse:
    settings = request.app.state.settings
    session_factory = request.app.state.session_factory
    indexer = getattr(request.app.state, "indexer", None)

    try:
        async with session_factory() as session:
            await session.execute(text("SELECT 1"))
            state = await session.get(ChainState, settings.chain_id)
            last_block = state.last_processed_block if state is not None else 0
    except Exception:  # noqa: BLE001
        return JSONResponse(
            status_code=503,
            content={"status": "unhealthy", "reason": "database_unavailable"},
        )

    head_block: int | None = getattr(indexer, "last_head_block", None) if indexer else None
    if head_block is None and indexer is not None:
        try:
            head_block = int(await indexer.w3.eth.block_number)
        except Exception:  # noqa: BLE001
            head_block = None

    if head_block is not None:
        lag_blocks = max(0, head_block - last_block)
        if lag_blocks > settings.confirmations + 50:
            return JSONResponse(
                status_code=503,
                content={
                    "status": "lagging",
                    "chainId": settings.chain_id,
                    "headBlock": head_block,
                    "lastProcessedBlock": last_block,
                    "lagBlocks": lag_blocks,
                },
            )
    else:
        lag_blocks = 0
        head_block = last_block

    return JSONResponse(
        status_code=200,
        content={
            "status": "ready",
            "chainId": settings.chain_id,
            "headBlock": head_block,
            "lastProcessedBlock": last_block,
            "lagBlocks": lag_blocks,
        },
    )
