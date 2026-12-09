from __future__ import annotations

import hashlib

import structlog
from fastapi import APIRouter, File, Request, UploadFile
from fastapi.responses import JSONResponse

from attest_api.errors import ApiError
from attest_api.security.ratelimit import limiter
from attest_api.services.pinata import pin_bytes_to_pinata
from attest_api.services.quota import check_and_record_pin_quota
from attest_api.services.siwe_auth import decode_bearer_jwt

log = structlog.get_logger(__name__)
router = APIRouter(prefix="/v1", tags=["pin"])

ALLOWED_CONTENT_TYPES = {
    "application/pdf",
    "image/png",
    "image/jpeg",
    "text/plain",
    "application/json",
    "application/zip",
    "application/octet-stream",
}


@router.post("/pin")
@limiter.limit("10/hour")
async def pin_file(request: Request, file: UploadFile = File(...)) -> JSONResponse:  # noqa: B008
    settings = request.app.state.settings
    if not settings.pinata_jwt:
        raise ApiError(503, "pinning_disabled", "IPFS pinning is not configured")

    address = decode_bearer_jwt(settings, request.headers.get("Authorization"))
    content_type = (file.content_type or "application/octet-stream").split(";")[0].strip().lower()
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise ApiError(415, "unsupported_media_type", f"Unsupported content type: {content_type}")

    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(65_536)
        if not chunk:
            break
        total += len(chunk)
        if total > settings.pin_max_bytes:
            raise ApiError(413, "payload_too_large", "File exceeds maximum pin size")
        chunks.append(chunk)

    if total == 0:
        raise ApiError(400, "empty_file", "Empty files cannot be pinned")

    data = b"".join(chunks)
    sha256_hex = "0x" + hashlib.sha256(data).hexdigest()

    session_factory = request.app.state.session_factory
    async with session_factory() as session:
        await check_and_record_pin_quota(
            session, address, total, settings.pin_daily_bytes_per_address
        )

    cid = await pin_bytes_to_pinata(
        settings.pinata_base_url,
        settings.pinata_jwt,
        data,
        sha256_hex,
        content_type,
    )
    log.info("pinned_file", address=address.lower(), size=total, cid=cid)
    return JSONResponse(status_code=201, content={"cid": cid, "size": total, "sha256": sha256_hex})
