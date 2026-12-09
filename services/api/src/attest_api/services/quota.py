from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from attest_api.errors import ApiError
from attest_api.models import PinUsage


async def check_and_record_pin_quota(
    session: AsyncSession,
    address: str,
    byte_count: int,
    daily_limit: int,
) -> None:
    today = datetime.now(tz=UTC).date()
    addr = address.lower()
    row = await session.get(PinUsage, (addr, today))
    used = row.bytes if row is not None else 0
    if used + byte_count > daily_limit:
        raise ApiError(429, "quota_exceeded", "Daily pin quota exceeded for this address")

    if row is None:
        session.add(PinUsage(address=addr, day=today, bytes=byte_count))
    else:
        row.bytes = used + byte_count
    await session.commit()
