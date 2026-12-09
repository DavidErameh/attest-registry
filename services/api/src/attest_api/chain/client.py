from __future__ import annotations

import asyncio
import random
from collections.abc import Awaitable, Callable
from typing import Any

from web3 import AsyncHTTPProvider, AsyncWeb3


def create_async_web3(rpc_url: str) -> AsyncWeb3[Any]:
    return AsyncWeb3(AsyncHTTPProvider(rpc_url, request_kwargs={"timeout": 15}))


async def with_backoff[T](
    fn: Callable[[], Awaitable[T]],
    *,
    max_attempts: int = 5,
    base_delay: float = 1.0,
    max_delay: float = 60.0,
) -> T:
    delay = base_delay
    for attempt in range(1, max_attempts + 1):
        try:
            return await fn()
        except Exception:
            if attempt == max_attempts:
                raise
            jitter = random.uniform(0, 0.25 * delay)
            await asyncio.sleep(min(delay + jitter, max_delay))
            delay = min(delay * 2, max_delay)
    raise RuntimeError("unreachable")
