# Operations Runbook

## 1. Restarting the API / Indexer
The indexer resumes from `chain_state.last_processed_block` idempotently. Restarting the process never duplicates rows.

## 2. Rebuilding the Index from Genesis
1. Stop the API / indexer process.
2. Truncate `attestations`, `issuers`, `block_hashes`, and `chain_state`.
3. Start the indexer (`RUN_INDEXER=true`); it will backfill from `REGISTRY_DEPLOY_BLOCK - 1`.
4. Verify parity with `python scripts/reconcile.py`.

## 3. Rotating `JWT_SECRET`
1. Generate a new 32+ character secret and update the secret manager.
2. Restart the API. Existing SIWE JWTs expire immediately (users simply re-sign SIWE on next pin).

## 4. Rotating `PINATA_JWT` & Takedown Procedure
1. Create a new upload-only Pinata JWT and update `PINATA_JWT` in the API environment.
2. To remove offending content: unpin the CID in Pinata. On-chain records remain immutable, while `/v1/pin` can be disabled immediately by unsetting `PINATA_JWT` (`503 pinning_disabled`).

## 5. RPC Failover
- **Web:** Configure `NEXT_PUBLIC_BACKUP_RPC_URL` alongside `NEXT_PUBLIC_RPC_URL` (`fallback` transport).
- **Indexer:** Uses exponential backoff (1s–60s + jitter) on RPC errors; update `RPC_URL` and restart if primary provider is down.
