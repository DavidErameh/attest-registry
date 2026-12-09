from __future__ import annotations

import re
from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel
from web3 import Web3

AttestationStatus = Literal["active", "revoked", "superseded"]

_HASH_RE = re.compile(r"^0x[0-9a-fA-F]{64}$")


def derive_status(revoked_at: datetime | None, superseded_by: int | None) -> AttestationStatus:
    if revoked_at is not None:
        return "revoked"
    if superseded_by is not None and superseded_by != 0:
        return "superseded"
    return "active"


def normalize_hash(value: str) -> str:
    if not _HASH_RE.match(value):
        raise ValueError("contentHash must be 0x + 64 hex chars")
    return value.lower()


def normalize_address(value: str) -> str:
    if not Web3.is_address(value):
        raise ValueError("address must be a valid 20-byte hex address")
    return value.lower()


def format_iso(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def checksum(addr: str) -> str:
    return str(Web3.to_checksum_address(addr))


class IssuerProfileOut(BaseModel):
    name: str
    url: str
    verified: bool


class AttestationOut(BaseModel):
    chainId: int
    id: str
    issuer: str
    issuerProfile: IssuerProfileOut
    contentHash: str
    cid: str | None
    status: AttestationStatus
    supersedes: str | None
    supersededBy: str | None
    createdAt: str
    createdBlock: int
    txHash: str
    revokedAt: str | None
    revokeReasonCid: str | None


class AttestationListOut(BaseModel):
    items: list[AttestationOut]
    nextBeforeId: str | None


class HashLookupOut(BaseModel):
    hash: str
    items: list[AttestationOut]


class IssuerTotalsOut(BaseModel):
    attested: int
    active: int
    revoked: int


class IssuerDetailOut(BaseModel):
    address: str
    name: str
    url: str
    verified: bool
    totals: IssuerTotalsOut


class StatsOut(BaseModel):
    attestations: int
    issuers: int
    verifiedIssuers: int
    lastProcessedBlock: int


class ErrorDetailOut(BaseModel):
    code: str
    message: str
    requestId: str


class ErrorResponseOut(BaseModel):
    error: ErrorDetailOut
