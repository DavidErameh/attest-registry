from __future__ import annotations

import asyncio
import contextlib
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from attest_api.db import create_engine_and_sessionmaker
from attest_api.errors import ApiError, api_error_handler
from attest_api.indexer.loop import Indexer
from attest_api.logging import configure_logging
from attest_api.routers import attestations, auth, health, issuers, pin, stats
from attest_api.security.headers import SecurityAndRequestIdMiddleware
from attest_api.security.ratelimit import limiter, rate_limit_exceeded_handler
from attest_api.settings import Settings


def create_app(
    settings: Settings | None = None,
    *,
    engine: AsyncEngine | None = None,
    session_factory: async_sessionmaker[AsyncSession] | None = None,
    indexer: Indexer | None = None,
) -> FastAPI:
    configure_logging()
    cfg = settings or Settings()  # type: ignore[call-arg]
    owns_engine = engine is None
    if engine is None or session_factory is None:
        engine, session_factory = create_engine_and_sessionmaker(cfg.database_url)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        stop_event = asyncio.Event()
        bg_task: asyncio.Task[None] | None = None
        if cfg.run_indexer:
            idx = app.state.indexer or Indexer(cfg, app.state.session_factory)
            app.state.indexer = idx
            bg_task = asyncio.create_task(idx.run_forever(stop_event))
        try:
            yield
        finally:
            stop_event.set()
            if bg_task is not None:
                bg_task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await bg_task
            if owns_engine and engine is not None:
                await engine.dispose()

    app = FastAPI(title="Attest Registry API", version="0.1.0", lifespan=lifespan)
    app.state.settings = cfg
    app.state.engine = engine
    app.state.session_factory = session_factory
    app.state.indexer = indexer
    app.state.limiter = limiter

    app.add_middleware(SecurityAndRequestIdMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.allowed_origins_list(),
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
    )

    app.add_exception_handler(ApiError, api_error_handler)
    app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)
    app.add_exception_handler(Exception, api_error_handler)

    app.include_router(health.router)
    app.include_router(attestations.router)
    app.include_router(issuers.router)
    app.include_router(stats.router)
    app.include_router(auth.router)
    app.include_router(pin.router)

    return app
