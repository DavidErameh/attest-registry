from __future__ import annotations

import re
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt
from eth_account import Account
from eth_account.messages import encode_defunct
from sqlalchemy.ext.asyncio import AsyncSession

from attest_api.errors import ApiError
from attest_api.models import AuthNonce
from attest_api.settings import Settings

_SIWE_HEADER_RE = re.compile(
    r"^(?P<domain>[^\s]+) wants you to sign in with your Ethereum account:\n(?P<address>0x[0-9a-fA-F]{40})\n"
)


@dataclass(frozen=True)
class ParsedSiwe:
    domain: str
    address: str
    uri: str
    version: str
    chain_id: int
    nonce: str
    issued_at: str
    expiration_time: str | None


def parse_eip4361(message_str: str) -> ParsedSiwe:
    text = message_str.replace("\r\n", "\n")
    m = _SIWE_HEADER_RE.match(text)
    if not m:
        raise ValueError("Invalid SIWE header")
    domain = m.group("domain")
    address = m.group("address")

    fields: dict[str, str] = {}
    for line in text[m.end() :].splitlines():
        if ": " in line:
            k, v = line.split(": ", 1)
            fields[k.strip()] = v.strip()

    uri = fields.get("URI")
    version = fields.get("Version")
    chain_id_str = fields.get("Chain ID")
    nonce = fields.get("Nonce")
    issued_at = fields.get("Issued At")
    if not (uri and version == "1" and chain_id_str and nonce and issued_at):
        raise ValueError("Missing required SIWE fields")

    return ParsedSiwe(
        domain=domain,
        address=address,
        uri=uri,
        version=version,
        chain_id=int(chain_id_str),
        nonce=nonce,
        issued_at=issued_at,
        expiration_time=fields.get("Expiration Time"),
    )


async def create_auth_nonce(session: AsyncSession) -> tuple[str, datetime]:
    nonce = secrets.token_hex(16)
    expires_at = datetime.now(tz=UTC) + timedelta(minutes=5)
    session.add(AuthNonce(nonce=nonce, expires_at=expires_at, used=False))
    await session.commit()
    return nonce, expires_at


def _parse_iso(ts: str | None) -> datetime | None:
    if not ts:
        return None
    norm = ts[:-1] + "+00:00" if ts.endswith("Z") else ts
    dt = datetime.fromisoformat(norm)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt


async def verify_siwe_and_mint_jwt(
    session: AsyncSession,
    settings: Settings,
    message_str: str,
    signature: str,
) -> tuple[str, str, datetime]:
    try:
        msg = parse_eip4361(message_str)
    except Exception as exc:
        raise ApiError(401, "unauthorized", "Malformed SIWE message") from exc

    if msg.domain != settings.siwe_domain:
        raise ApiError(401, "unauthorized", "SIWE domain mismatch")
    if msg.chain_id != settings.chain_id:
        raise ApiError(401, "unauthorized", "SIWE chainId mismatch")

    now = datetime.now(tz=UTC)
    issued_at = _parse_iso(msg.issued_at)
    if issued_at is None or abs((now - issued_at).total_seconds()) > 300:
        raise ApiError(401, "unauthorized", "SIWE issuedAt out of window")

    exp_time = _parse_iso(msg.expiration_time)
    if exp_time is not None and exp_time <= now:
        raise ApiError(401, "unauthorized", "SIWE message expired")

    nonce_row = await session.get(AuthNonce, msg.nonce)
    if nonce_row is None or nonce_row.used:
        raise ApiError(401, "unauthorized", "Invalid or already used nonce")
    row_exp = nonce_row.expires_at
    if row_exp.tzinfo is None:
        row_exp = row_exp.replace(tzinfo=UTC)
    if row_exp <= now:
        raise ApiError(401, "unauthorized", "Expired nonce")

    try:
        recovered = str(Account.recover_message(encode_defunct(text=message_str), signature=signature))
    except Exception as exc:
        raise ApiError(401, "unauthorized", "Invalid SIWE signature") from exc

    if recovered.lower() != msg.address.lower():
        raise ApiError(401, "unauthorized", "SIWE signer mismatch")

    nonce_row.used = True
    await session.commit()

    expires_at = now + timedelta(minutes=settings.jwt_ttl_minutes)
    token = jwt.encode(
        {
            "sub": msg.address,
            "iat": int(now.timestamp()),
            "exp": int(expires_at.timestamp()),
            "aud": "attest-api",
        },
        settings.jwt_secret,
        algorithm="HS256",
    )
    return token, msg.address, expires_at


def decode_bearer_jwt(settings: Settings, authorization: str | None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise ApiError(401, "unauthorized", "Missing bearer token")
    token = authorization.removeprefix("Bearer ").strip()
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=["HS256"],
            audience="attest-api",
        )
    except jwt.PyJWTError as exc:
        raise ApiError(401, "unauthorized", "Invalid or expired token") from exc

    sub = payload.get("sub")
    if not isinstance(sub, str) or not sub:
        raise ApiError(401, "unauthorized", "Token missing subject")
    return sub
