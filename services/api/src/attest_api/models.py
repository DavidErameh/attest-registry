from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from attest_api.db import Base


class ChainState(Base):
    __tablename__ = "chain_state"

    chain_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    last_processed_block: Mapped[int] = mapped_column(BigInteger, nullable=False)
    last_processed_hash: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class BlockHash(Base):
    __tablename__ = "block_hashes"

    chain_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    block_number: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    block_hash: Mapped[str] = mapped_column(Text, nullable=False)


class AttestationRow(Base):
    __tablename__ = "attestations"
    __table_args__ = (
        UniqueConstraint("chain_id", "tx_hash", "log_index", name="uq_att_tx_log"),
        Index("ix_att_hash", "chain_id", "content_hash"),
        Index("ix_att_issuer", "chain_id", "issuer", "id"),
        Index("ix_att_block", "chain_id", "created_block"),
    )

    chain_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    issuer: Mapped[str] = mapped_column(Text, nullable=False)
    content_hash: Mapped[str] = mapped_column(Text, nullable=False)
    cid_hex: Mapped[str] = mapped_column(Text, nullable=False, default="")
    cid: Mapped[str | None] = mapped_column(Text, nullable=True)
    supersedes: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    superseded_by: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    created_ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_block: Mapped[int] = mapped_column(BigInteger, nullable=False)
    tx_hash: Mapped[str] = mapped_column(Text, nullable=False)
    log_index: Mapped[int] = mapped_column(Integer, nullable=False)
    revoked_ts: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revoke_reason_cid: Mapped[str | None] = mapped_column(Text, nullable=True)
    revoked_block: Mapped[int | None] = mapped_column(BigInteger, nullable=True)


class IssuerRow(Base):
    __tablename__ = "issuers"

    chain_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    address: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False, default="")
    url: Mapped[str] = mapped_column(Text, nullable=False, default="")
    verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    updated_block: Mapped[int] = mapped_column(BigInteger, nullable=False)


class AuthNonce(Base):
    __tablename__ = "auth_nonces"

    nonce: Mapped[str] = mapped_column(Text, primary_key=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class PinUsage(Base):
    __tablename__ = "pin_usage"

    address: Mapped[str] = mapped_column(Text, primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    bytes: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
