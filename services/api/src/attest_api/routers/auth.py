from __future__ import annotations

from fastapi import APIRouter, Request
from pydantic import BaseModel

from attest_api.schemas import format_iso
from attest_api.security.ratelimit import limiter
from attest_api.services.siwe_auth import create_auth_nonce, verify_siwe_and_mint_jwt

router = APIRouter(prefix="/v1/auth", tags=["auth"])


class NonceOut(BaseModel):
    nonce: str
    expiresAt: str


class VerifyIn(BaseModel):
    message: str
    signature: str


class VerifyOut(BaseModel):
    token: str
    address: str
    expiresAt: str


@router.post("/nonce", response_model=NonceOut)
@limiter.limit("20/minute")
async def get_nonce(request: Request) -> NonceOut:
    session_factory = request.app.state.session_factory
    async with session_factory() as session:
        nonce, expires_at = await create_auth_nonce(session)
    return NonceOut(nonce=nonce, expiresAt=format_iso(expires_at) or "")


@router.post("/verify", response_model=VerifyOut)
@limiter.limit("20/minute")
async def verify_siwe(request: Request, body: VerifyIn) -> VerifyOut:
    settings = request.app.state.settings
    session_factory = request.app.state.session_factory
    async with session_factory() as session:
        token, address, expires_at = await verify_siwe_and_mint_jwt(
            session, settings, body.message, body.signature
        )
    return VerifyOut(token=token, address=address, expiresAt=format_iso(expires_at) or "")
