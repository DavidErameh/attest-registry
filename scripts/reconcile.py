#!/usr/bin/env python3
from __future__ import annotations

import asyncio
import sys

from eth_utils import to_hex
from sqlalchemy import select

from attest_api.chain.abi import load_abi
from attest_api.chain.client import create_async_web3
from attest_api.db import create_engine_and_sessionmaker
from attest_api.models import AttestationRow
from attest_api.settings import Settings


async def main() -> int:
    settings = Settings()  # type: ignore[call-arg]
    w3 = create_async_web3(settings.rpc_url)
    contract = w3.eth.contract(
        address=w3.to_checksum_address(settings.registry_address),
        abi=load_abi(),
    )
    count = int(await contract.functions.attestationCount().call())
    engine, session_factory = create_engine_and_sessionmaker(settings.database_url)
    mismatches = 0

    try:
        async with session_factory() as session:
            db_rows = {
                row.id: row
                for row in (
                    await session.execute(
                        select(AttestationRow).where(
                            AttestationRow.chain_id == settings.chain_id
                        )
                    )
                )
                .scalars()
                .all()
            }

        for att_id in range(1, count + 1):
            rec = await contract.functions.getAttestation(att_id).call()
            issuer = str(rec[0]).lower()
            revoked_at = int(rec[2])
            content_hash = to_hex(rec[3]).lower()
            superseded_by = int(rec[5])

            row = db_rows.get(att_id)
            if row is None:
                print(f"MISMATCH id={att_id}: missing in DB")
                mismatches += 1
                continue
            if row.issuer != issuer or row.content_hash != content_hash:
                print(f"MISMATCH id={att_id}: issuer/hash differs")
                mismatches += 1
            if (row.revoked_ts is not None) != (revoked_at != 0):
                print(f"MISMATCH id={att_id}: revoked state differs")
                mismatches += 1
            if (row.superseded_by or 0) != superseded_by:
                print(f"MISMATCH id={att_id}: supersededBy differs")
                mismatches += 1
    finally:
        await engine.dispose()

    print(f"Reconciled {count} attestations, {mismatches} mismatches.")
    return 1 if mismatches else 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
