from __future__ import annotations

from fastapi import APIRouter, Request
from sqlalchemy import case, func, select

from attest_api.errors import ApiError
from attest_api.models import AttestationRow, IssuerRow
from attest_api.schemas import IssuerDetailOut, IssuerTotalsOut, checksum, normalize_address
from attest_api.security.ratelimit import limiter

router = APIRouter(prefix="/v1", tags=["issuers"])


@router.get("/issuers/{address}", response_model=IssuerDetailOut)
@limiter.limit("120/minute")
async def get_issuer(request: Request, address: str) -> IssuerDetailOut:
    try:
        norm_addr = normalize_address(address)
    except ValueError as exc:
        raise ApiError(400, "invalid_address", str(exc)) from exc

    settings = request.app.state.settings
    session_factory = request.app.state.session_factory

    async with session_factory() as session:
        issuer = await session.get(IssuerRow, (settings.chain_id, norm_addr))
        counts_stmt = select(
            func.count(AttestationRow.id),
            func.sum(
                case(
                    (
                        (AttestationRow.revoked_ts.is_(None))
                        & (AttestationRow.superseded_by.is_(None)),
                        1,
                    ),
                    else_=0,
                )
            ),
            func.sum(case((AttestationRow.revoked_ts.is_not(None), 1), else_=0)),
        ).where(
            AttestationRow.chain_id == settings.chain_id,
            AttestationRow.issuer == norm_addr,
        )
        row = (await session.execute(counts_stmt)).one()

    attested = int(row[0] or 0)
    active = int(row[1] or 0)
    revoked = int(row[2] or 0)

    return IssuerDetailOut(
        address=checksum(norm_addr),
        name=issuer.name if issuer else "",
        url=issuer.url if issuer else "",
        verified=issuer.verified if issuer else False,
        totals=IssuerTotalsOut(attested=attested, active=active, revoked=revoked),
    )
