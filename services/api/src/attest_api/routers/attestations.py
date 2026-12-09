from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query, Request
from sqlalchemy import select

from attest_api.errors import ApiError
from attest_api.models import AttestationRow, IssuerRow
from attest_api.schemas import (
    AttestationListOut,
    AttestationOut,
    AttestationStatus,
    HashLookupOut,
    IssuerProfileOut,
    checksum,
    derive_status,
    format_iso,
    normalize_address,
    normalize_hash,
)
from attest_api.security.ratelimit import limiter

router = APIRouter(prefix="/v1", tags=["attestations"])


def _to_out(row: AttestationRow, issuer: IssuerRow | None) -> AttestationOut:
    profile = IssuerProfileOut(
        name=issuer.name if issuer else "",
        url=issuer.url if issuer else "",
        verified=issuer.verified if issuer else False,
    )
    return AttestationOut(
        chainId=row.chain_id,
        id=str(row.id),
        issuer=checksum(row.issuer),
        issuerProfile=profile,
        contentHash=row.content_hash,
        cid=row.cid,
        status=derive_status(row.revoked_ts, row.superseded_by),
        supersedes=str(row.supersedes) if row.supersedes is not None else None,
        supersededBy=str(row.superseded_by) if row.superseded_by is not None else None,
        createdAt=format_iso(row.created_ts) or "",
        createdBlock=row.created_block,
        txHash=row.tx_hash,
        revokedAt=format_iso(row.revoked_ts),
        revokeReasonCid=row.revoke_reason_cid,
    )


@router.get("/attestations", response_model=AttestationListOut)
@limiter.limit("120/minute")
async def list_attestations(
    request: Request,
    hash: Annotated[str | None, Query()] = None,
    issuer: Annotated[str | None, Query()] = None,
    status: Annotated[AttestationStatus | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    beforeId: Annotated[int | None, Query(ge=1)] = None,
) -> AttestationListOut:
    settings = request.app.state.settings
    session_factory = request.app.state.session_factory

    norm_hash: str | None = None
    if hash is not None and hash != "":
        try:
            norm_hash = normalize_hash(hash)
        except ValueError as exc:
            raise ApiError(400, "invalid_hash", str(exc)) from exc

    norm_issuer: str | None = None
    if issuer is not None and issuer != "":
        try:
            norm_issuer = normalize_address(issuer)
        except ValueError as exc:
            raise ApiError(400, "invalid_address", str(exc)) from exc

    async with session_factory() as session:
        stmt = (
            select(AttestationRow, IssuerRow)
            .outerjoin(
                IssuerRow,
                (AttestationRow.chain_id == IssuerRow.chain_id)
                & (AttestationRow.issuer == IssuerRow.address),
            )
            .where(AttestationRow.chain_id == settings.chain_id)
        )
        if norm_hash is not None:
            stmt = stmt.where(AttestationRow.content_hash == norm_hash)
        if norm_issuer is not None:
            stmt = stmt.where(AttestationRow.issuer == norm_issuer)
        if status == "revoked":
            stmt = stmt.where(AttestationRow.revoked_ts.is_not(None))
        elif status == "superseded":
            stmt = stmt.where(
                AttestationRow.revoked_ts.is_(None),
                AttestationRow.superseded_by.is_not(None),
            )
        elif status == "active":
            stmt = stmt.where(
                AttestationRow.revoked_ts.is_(None),
                AttestationRow.superseded_by.is_(None),
            )
        if beforeId is not None:
            stmt = stmt.where(AttestationRow.id < beforeId)

        stmt = stmt.order_by(AttestationRow.id.desc()).limit(limit + 1)
        rows = list((await session.execute(stmt)).all())

    has_more = len(rows) > limit
    page = rows[:limit]
    items = [_to_out(att, iss) for att, iss in page]
    next_before = items[-1].id if has_more and items else None
    return AttestationListOut(items=items, nextBeforeId=next_before)


@router.get("/attestations/{attestation_id}", response_model=AttestationOut)
@limiter.limit("120/minute")
async def get_attestation(request: Request, attestation_id: int) -> AttestationOut:
    settings = request.app.state.settings
    session_factory = request.app.state.session_factory

    async with session_factory() as session:
        stmt = (
            select(AttestationRow, IssuerRow)
            .outerjoin(
                IssuerRow,
                (AttestationRow.chain_id == IssuerRow.chain_id)
                & (AttestationRow.issuer == IssuerRow.address),
            )
            .where(
                AttestationRow.chain_id == settings.chain_id,
                AttestationRow.id == attestation_id,
            )
        )
        row = (await session.execute(stmt)).first()
    if row is None:
        raise ApiError(404, "not_found", f"Attestation {attestation_id} not found")
    att, iss = row
    return _to_out(att, iss)


@router.get("/hashes/{content_hash}", response_model=HashLookupOut)
@limiter.limit("120/minute")
async def get_by_hash(request: Request, content_hash: str) -> HashLookupOut:
    try:
        norm_hash = normalize_hash(content_hash)
    except ValueError as exc:
        raise ApiError(400, "invalid_hash", str(exc)) from exc

    settings = request.app.state.settings
    session_factory = request.app.state.session_factory

    async with session_factory() as session:
        stmt = (
            select(AttestationRow, IssuerRow)
            .outerjoin(
                IssuerRow,
                (AttestationRow.chain_id == IssuerRow.chain_id)
                & (AttestationRow.issuer == IssuerRow.address),
            )
            .where(
                AttestationRow.chain_id == settings.chain_id,
                AttestationRow.content_hash == norm_hash,
            )
        )
        rows = list((await session.execute(stmt)).all())

    items = [_to_out(att, iss) for att, iss in rows]
    items.sort(key=lambda x: (not x.issuerProfile.verified, -int(x.id)))
    return HashLookupOut(hash=norm_hash, items=items)
