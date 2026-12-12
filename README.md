# Attest Registry

Public, read-mostly web app, FastAPI indexer/pin proxy, and immutable EVM registry (`AttestationRegistry.sol`) for SHA-256 file-integrity attestations.

[![contracts](https://github.com/DavidErameh/attest-registry/actions/workflows/contracts.yml/badge.svg)](https://github.com/DavidErameh/attest-registry/actions/workflows/contracts.yml)
[![api](https://github.com/DavidErameh/attest-registry/actions/workflows/api.yml/badge.svg)](https://github.com/DavidErameh/attest-registry/actions/workflows/api.yml)
[![web](https://github.com/DavidErameh/attest-registry/actions/workflows/web.yml/badge.svg)](https://github.com/DavidErameh/attest-registry/actions/workflows/web.yml)

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js app\nviem + wagmi]
    W[Hash Web Worker\nSHA-256 chunked]
  end
  subgraph Chain[L2 chain: Base Sepolia / Base]
    C[AttestationRegistry\nimmutable, no funds]
  end
  subgraph Backend[FastAPI service]
    API[Read API + Auth + Pin proxy]
    IDX[Indexer loop]
    DB[(Postgres)]
  end
  P[Pinata / IPFS]
  UI -- file never leaves --> W
  UI -- trustless reads --> C
  UI -- writes via wallet --> C
  UI -- lists, search, pin --> API
  IDX -- eth_getLogs --> C
  IDX --> DB
  API --> DB
  API -- JWT server-side only --> P
```

- **Trustless verification:** Browser hashes files in 4 MiB chunks via a Web Worker and reads `AttestationRegistry.sol` directly over RPC. File bytes never leave the browser on Verify, and verification still works if the backend is offline.
- **Immutable contract:** Append-only records, `Ownable2Step`, zero ETH held (`receive`/`fallback` omitted).

## Quick Start

### 1. Smart Contracts (`contracts/`)
```bash
cd contracts
forge build
forge test -vvv
```

### 2. Backend API & Indexer (`services/api/`)
```bash
cd services/api
uv sync
uv run ruff check .
uv run mypy --strict src
uv run pytest -q
```

### 3. Web App (`apps/web/`)
```bash
cd apps/web
pnpm install
pnpm tsc --noEmit
pnpm lint
pnpm vitest run
pnpm build
```

## Documentation & Security

- [Architecture](docs/ARCHITECTURE.md)
- [Threat Model](docs/THREAT_MODEL.md)
- [Slither Triage](docs/SLITHER_TRIAGE.md)
- [Traceability Matrix](docs/TRACEABILITY.md)
- [Limitations](docs/LIMITATIONS.md)
- [Operations Runbook](docs/RUNBOOK.md)
- [Deployments](docs/DEPLOYMENTS.md)
- [Decisions Log](docs/DECISIONS.md)
- [Security Policy](SECURITY.md)

## Test & Coverage Metrics

- **Smart Contracts (`contracts/`):** `40` test suites/cases passing (`33` unit tests, `6` fuzz tests at `1,000` runs each, `7` invariant checks across `256` runs / `16,384` calls with `0` reverts); `100.00%` line (`68/68`), statement (`79/79`), branch (`18/18`), and function (`12/12`) coverage on `src/AttestationRegistry.sol` (`74.07%` total lines / `89.66%` total branches including scripts and test helpers).
- **Backend API (`services/api/`):** `10` passing (`pytest`)
- **Web App (`apps/web/`):** `19` passing across `6` files (`vitest run`)

## Limitations

An attestation proves only that a specific wallet registered a specific SHA-256 byte sequence at or before a block timestamp, and whether it has been revoked or superseded. It does **not** prove legal validity, authorship, or truth of the document's contents. See [docs/LIMITATIONS.md](docs/LIMITATIONS.md).
