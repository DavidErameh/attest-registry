"""init schema

Revision ID: 0001_init
Revises:
Create Date: 2026-12-09
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001_init"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "chain_state",
        sa.Column("chain_id", sa.BigInteger(), primary_key=True),
        sa.Column("last_processed_block", sa.BigInteger(), nullable=False),
        sa.Column("last_processed_hash", sa.Text(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    )

    op.create_table(
        "block_hashes",
        sa.Column("chain_id", sa.BigInteger(), primary_key=True),
        sa.Column("block_number", sa.BigInteger(), primary_key=True),
        sa.Column("block_hash", sa.Text(), nullable=False),
    )

    op.create_table(
        "attestations",
        sa.Column("chain_id", sa.BigInteger(), nullable=False),
        sa.Column("id", sa.BigInteger(), nullable=False),
        sa.Column("issuer", sa.Text(), nullable=False),
        sa.Column("content_hash", sa.Text(), nullable=False),
        sa.Column("cid_hex", sa.Text(), nullable=False, server_default=""),
        sa.Column("cid", sa.Text(), nullable=True),
        sa.Column("supersedes", sa.BigInteger(), nullable=True),
        sa.Column("superseded_by", sa.BigInteger(), nullable=True),
        sa.Column("created_ts", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_block", sa.BigInteger(), nullable=False),
        sa.Column("tx_hash", sa.Text(), nullable=False),
        sa.Column("log_index", sa.Integer(), nullable=False),
        sa.Column("revoked_ts", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoke_reason_cid", sa.Text(), nullable=True),
        sa.Column("revoked_block", sa.BigInteger(), nullable=True),
        sa.PrimaryKeyConstraint("chain_id", "id"),
        sa.UniqueConstraint("chain_id", "tx_hash", "log_index", name="uq_att_tx_log"),
    )
    op.create_index("ix_att_hash", "attestations", ["chain_id", "content_hash"])
    op.create_index("ix_att_issuer", "attestations", ["chain_id", "issuer", "id"])
    op.create_index("ix_att_block", "attestations", ["chain_id", "created_block"])

    op.create_table(
        "issuers",
        sa.Column("chain_id", sa.BigInteger(), nullable=False),
        sa.Column("address", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False, server_default=""),
        sa.Column("url", sa.Text(), nullable=False, server_default=""),
        sa.Column("verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("updated_block", sa.BigInteger(), nullable=False),
        sa.PrimaryKeyConstraint("chain_id", "address"),
    )

    op.create_table(
        "auth_nonces",
        sa.Column("nonce", sa.Text(), primary_key=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )

    op.create_table(
        "pin_usage",
        sa.Column("address", sa.Text(), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("bytes", sa.BigInteger(), nullable=False, server_default="0"),
        sa.PrimaryKeyConstraint("address", "day"),
    )


def downgrade() -> None:
    op.drop_table("pin_usage")
    op.drop_table("auth_nonces")
    op.drop_table("issuers")
    op.drop_index("ix_att_block", table_name="attestations")
    op.drop_index("ix_att_issuer", table_name="attestations")
    op.drop_index("ix_att_hash", table_name="attestations")
    op.drop_table("attestations")
    op.drop_table("block_hashes")
    op.drop_table("chain_state")
