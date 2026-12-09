# PRD + Build Guide: Attest Registry

**Working title:** Attest Registry (`attest-registry`)
**Type:** Public, read-mostly web app + on-chain registry for file-integrity attestations
**Owner:** David Erameh
**Status:** Draft v1.0 (spec for an AI build agent plus a human reviewer)
**Predecessor:** `verif-chain-ipfs` (v1, Sepolia demo). This project is a new monorepo; v1 stays untouched as history.
**Project folder:** `c:\Users\Administrator\Blockchain Projects\attest-registry`

> **How to read this document.** Sections 1-9 say *what* to build. Section 10 is the *ordered build guide*. Section 11 is the *test guide*. Section 12 onward covers CI, deployment, and launch. Appendices hold the scaffold script and the agent kickoff prompt. Everything marked **MUST** is required for the milestone to count as done.
>
> **Versions.** Package versions are deliberately not pinned here. The agent MUST install the latest stable release of each tool, pin the exact resolved versions in lockfiles, and note any API differences from the samples in this document (especially wagmi, RainbowKit, Next.js, and Foundry flags, which change often).

---

## Table of contents

1. [Product overview](#1-product-overview)
2. [Scope, priorities, milestones](#2-scope-priorities-milestones)
3. [Architecture](#3-architecture)
4. [Tooling and prerequisites](#4-tooling-and-prerequisites)
5. [Repository scaffolding](#5-repository-scaffolding)
6. [Smart contract specification](#6-smart-contract-specification)
7. [Backend specification (Python / FastAPI)](#7-backend-specification-python--fastapi)
8. [Frontend specification (Next.js / TypeScript)](#8-frontend-specification-nextjs--typescript)
9. [Cross-cutting requirements](#9-cross-cutting-requirements)
10. [Step-by-step build guide](#10-step-by-step-build-guide)
11. [Test guide](#11-test-guide)
12. [CI/CD](#12-cicd)
13. [Deployment and launch](#13-deployment-and-launch)
14. [Definition of done and risk register](#14-definition-of-done-and-risk-register)
15. [Appendices](#15-appendices)

---

## 0. Rules for the build agent (read first)

These rules apply to every step. If a rule conflicts with a task, the rule wins and the agent asks the human.

**Secrets and keys**
1. NEVER ask the human to paste a private key, JWT, or API key into the chat. Keys live only in a local `.env` (gitignored) or an encrypted Foundry keystore.
2. NEVER print, log, commit, or echo secret values. Scripts print only variable *names* and whether they are set.
3. Deploy with a Foundry keystore (`cast wallet import`) or a hardware wallet, not a plaintext key. The only plaintext key allowed is Anvil's public default key, for local chains only.
4. The agent has no access to production servers or any mainnet key. Mainnet deployment is performed by the human; the agent prepares scripts and a checklist only.

**Process**
5. Work in the milestone order of Section 10. Do not start a milestone until the previous one's acceptance criteria pass.
6. After every task: run the relevant tests and linter, then make one small commit using Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
7. Never weaken or delete a test to make a build pass. If a test is wrong, explain why in the commit message and fix it.
8. If the spec is ambiguous or a dependency's API differs from the sample code, choose the safest option, write the decision in `docs/DECISIONS.md` (date, decision, reason), and continue.
9. Never deploy to mainnet, never use real funds, and never run scripts with `CONFIRM_MAINNET=yes`.
10. Do not add features outside the current priority tier (Section 2) without asking.

**Quality bar**
11. TypeScript strict mode, no `any` without a comment. Python fully type-hinted and `mypy --strict` clean. Solidity `forge fmt` clean with NatSpec on every external function.
12. Every external or untrusted input is validated (hashes, addresses, sizes, content types).

---

## 1. Product overview

### 1.1 Problem
People and organizations need a cheap, independent way to prove that a file (a certificate, report, dataset, release artifact, evidence file) **existed in an exact form at a point in time and has not been altered since**, without having to trust the publisher's website or any single server.

### 1.2 Solution
A small immutable smart contract stores `SHA-256(file)` together with the issuer's address, timestamp, and optional IPFS CID. A web app lets anyone drop a file, hash it **in their own browser**, and check it against the chain. The Verify path needs no wallet, no account, and no trust in our backend.

### 1.3 Goals
- G1. Anyone can verify a file in under 30 seconds with no wallet and no signup.
- G2. Issuers can register, revoke, and supersede attestations with a wallet.
- G3. Verification works even if our backend is completely offline (it reads the chain directly).
- G4. The contract holds no funds, has no upgrade proxy, and cannot alter or delete records.
- G5. The project is auditable: tests, invariants, threat model, and published limitations.

### 1.4 Non-goals (v1)
- Proving a document is *true*, *authentic in a legal sense*, or *authored* by a named person.
- KYC or legal identity of issuers.
- Storing files on-chain.
- Token, fees, or payments of any kind.
- Supporting multiple chains in one deployment (one chain per deployment, chosen by env).

### 1.5 What an attestation proves (copy this into the About page)
| Proves | Does NOT prove |
| :--- | :--- |
| This exact byte sequence was registered | That the content is true or accurate |
| By this wallet address | Who controls that address in real life (unless the issuer is a *verified issuer*) |
| At or before this block timestamp | That it was created at that time (only that it existed by then) |
| It has not been revoked or superseded *as of now* | Legal validity of any document |

### 1.6 Personas
| Persona | Need | Key flows |
| :--- | :--- | :--- |
| **Verifier** (anyone) | "Is this file the one the issuer registered?" | Drop file, see result; open `/a/{id}` link from a QR code or email |
| **Issuer** (org or individual) | Register files and later revoke or replace | Connect wallet, issue, revoke, supersede, set profile |
| **Maintainer** (David / multisig) | Keep the platform honest | Grant or remove the "verified issuer" badge, monitor health |

### 1.6.1 Key user stories (each maps to tests in Section 11)
- US-1: As a verifier, I drop a file and see **Verified / Revoked / Superseded / Not registered**.
- US-2: As a verifier, I open `/a/12` and see the full record and can optionally drop the file or re-fetch it from IPFS to compare hashes.
- US-3: As an issuer, I connect a wallet, drop a file, optionally pin it, and submit one transaction.
- US-4: As an issuer, I revoke an attestation with an optional reason.
- US-5: As an issuer, I replace an attestation with a new version and the old one shows "superseded by #N".
- US-6: As an issuer, I set a display name and URL for my address.
- US-7: As a maintainer, I mark an issuer as verified through the multisig; the badge appears in the UI.
- US-8: As anyone, I can browse recent attestations and an issuer's history.

---

## 2. Scope, priorities, milestones

### 2.1 Priority tiers
| Tier | Contents | Ship gate |
| :--- | :--- | :--- |
| **P0 (MVP, must ship)** | `attest`, `revoke`, supersede pointer, issuer profile, verified-issuer flag, paginated views; Verify page; Attestation detail page; Issue page; Issuer page; indexer + read API; auth-gated pinning proxy; CI; threat model; testnet deployment | Required for any public launch |
| **P1** | EIP-712 relayed attestations (`attestBySig`); Merkle batch attestations; Explore page filters; custom RPC setting; Playwright E2E in CI | Before mainnet if time allows |
| **P2** | Salted-hash privacy mode; client-side encryption before pinning; Arweave archive via Irys; second pinning provider; i18n | After launch |

### 2.2 Milestones and estimates
Estimates assume one focused human reviewing an agent's work. A real weekend covers **M0-M4**. Plan M5-M8 for the following week.

| ID | Milestone | Est. |
| :--- | :--- | :--- |
| M0 | Scaffold, tooling, CI skeleton | 1-2 h |
| M1 | Contract P0 + unit tests | 4-6 h |
| M2 | Fuzz + invariants + static analysis + coverage gate | 3-5 h |
| M3 | Local + L2 testnet deploy, ABI sync, `deployments/` record | 1-2 h |
| M4 | Backend: DB, indexer, read API | 6-8 h |
| M5 | Frontend: Verify + Attestation detail | 5-7 h |
| M6 | Frontend: wallet, Issue, Issuer, Explore + auth-gated pinning | 6-8 h |
| M7 | Hardening: headers, rate limits, threat model, docs, legal pages, monitoring | 4-6 h |
| M8 | Staging E2E on testnet, then **human-gated** mainnet launch | 3-5 h |

---

## 3. Architecture

### 3.1 Component diagram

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

### 3.2 Trust model (the most important design rule)
- **Verification path is trustless:** browser hashes the file, reads `idsByHash` and `getAttestation` directly from the chain via RPC. The backend is NOT in this path.
- **Backend is a convenience layer:** it powers lists, search, issuer history, stats, and the pinning proxy. If it is down, Verify and detail pages still work. The UI MUST degrade gracefully (hide Explore, show a notice).
- **Contract is the single source of truth.** The database is a cache that can be rebuilt from logs at any time.

### 3.3 Data flows

**Verify by file**
1. User drops file. A Web Worker computes SHA-256 in 4 MiB chunks and reports progress.
2. UI calls `idsByHashCount(hash)` then `idsByHash(hash, 0, 50)` and multicalls `getAttestation(id)` for each id, plus `profileOf` and `isVerifiedIssuer` for each distinct issuer.
3. UI renders a result per attestation, sorted: verified issuer first, then newest first.

**Issue**
1. User connects a wallet and drops a file. Worker computes the hash.
2. (Optional) User toggles "Pin to IPFS". UI signs in with an EIP-4361 (SIWE) message, gets a short-lived JWT, uploads to `POST /v1/pin`, and receives a CID.
3. UI simulates then sends `attest(hash, cidBytes, supersedesId)`. UI waits for the receipt, then shows the shareable link `/a/{id}`.

**Index**
1. Indexer loop reads logs from `last_processed_block + 1` to `head - CONFIRMATIONS` in batches, upserts rows idempotently, records block hashes, and handles reorgs (Section 7.4).

---

## 4. Tooling and prerequisites

### 4.1 Machine setup (Windows)
Use **WSL2 (Ubuntu)** for Foundry, Slither, Echidna, and Python tooling; Windows-native toolchains for these are fragile.

| Tool | Purpose | Install (inside WSL2 Ubuntu unless stated) |
| :--- | :--- | :--- |
| Git | VCS | `sudo apt install git` |
| Foundry | `forge`, `cast`, `anvil` | `curl -L https://foundry.paradigm.xyz \| bash` then `foundryup` |
| Node.js LTS + pnpm | Frontend | `corepack enable` then `corepack prepare pnpm@latest --activate` |
| Python 3.12+ and `uv` | Backend | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| Slither | Static analysis | `pipx install slither-analyzer` (needs `solc-select`) |
| Echidna | Property fuzzing (optional but recommended) | Download release binary from the Echidna GitHub releases page |
| Docker Desktop | Local Postgres | Windows installer; enable WSL2 integration |
| `gh` CLI | Release automation | https://cli.github.com |
| `jq` | ABI extraction | `sudo apt install jq` |

**Path note.** The project lives at `c:\Users\Administrator\Blockchain Projects\attest-registry`. From WSL that is `/mnt/c/Users/Administrator/Blockchain Projects/attest-registry` (note the space; always quote it). File watching and installs are much faster if the repo lives in the WSL filesystem (`~/projects/attest-registry`) and you open it from Windows via `\\wsl$\Ubuntu\home\<you>\projects`. Either works; pick one and do not mix.

### 4.2 Accounts and services (all free tiers)
| Service | Needed for | Variable |
| :--- | :--- | :--- |
| Alchemy or Infura (Base Sepolia, later Base) | RPC | `BASE_SEPOLIA_RPC_URL`, `BASE_RPC_URL` |
| Etherscan (API V2 key; covers Base) | Contract verification | `ETHERSCAN_API_KEY` |
| Pinata | IPFS pinning | `PINATA_JWT` (upload-only scope) |
| WalletConnect Cloud | Wallet modal | `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` |
| Vercel | Frontend hosting | n/a |
| Render / Railway / Fly.io | API + Postgres | n/a |
| Safe (app.safe.global) | Owner multisig (mainnet) | `OWNER_ADDRESS` |
| Sentry (optional) | Error tracking | `SENTRY_DSN` |

**Testnet ETH.** Base Sepolia ETH comes from faucets (Coinbase, Alchemy, etc.). If a faucet demands mainnet balance, try another. You already hold Ethereum Sepolia ETH, so the chain is configurable and you may develop on Ethereum Sepolia first; just keep one chain per deployment.

### 4.3 Chain choice
- Target: **Base Sepolia (84532)** for staging, **Base mainnet (8453)** for production. All chain-specific values come from env; no chain is hard-coded outside `chains.ts` / settings.
- Local: Anvil (31337) for all automated tests.

---

## 5. Repository scaffolding

### 5.1 Directory tree (create exactly this)

```
attest-registry/
├── README.md
├── LICENSE                         # MIT
├── SECURITY.md                     # vuln disclosure policy + contact
├── Makefile
├── docker-compose.yml              # local Postgres (+ optional api)
├── .gitignore
├── .editorconfig
├── .env.example                    # names only, never values
├── .github/
│   ├── workflows/
│   │   ├── contracts.yml
│   │   ├── api.yml
│   │   └── web.yml
│   ├── dependabot.yml
│   └── pull_request_template.md
├── docs/
│   ├── PRD.md                      # copy of this document
│   ├── ARCHITECTURE.md
│   ├── THREAT_MODEL.md
│   ├── LIMITATIONS.md
│   ├── DECISIONS.md                # agent decision log
│   ├── RUNBOOK.md
│   └── DEPLOYMENTS.md
├── deployments/
│   └── .gitkeep                    # <chainId>.json written by deploy script
├── packages/
│   └── abi/
│       └── AttestationRegistry.abi.json   # generated by `make abi`, committed
├── contracts/                      # Foundry project
│   ├── foundry.toml
│   ├── remappings.txt
│   ├── slither.config.json
│   ├── echidna.yaml
│   ├── src/
│   │   ├── AttestationRegistry.sol
│   │   └── interfaces/IAttestationRegistry.sol
│   ├── script/
│   │   ├── Deploy.s.sol
│   │   └── SetVerifiedIssuer.s.sol
│   └── test/
│       ├── AttestationRegistry.t.sol          # unit tests
│       ├── AttestationRegistry.fuzz.t.sol     # fuzz tests
│       ├── invariant/
│       │   ├── Handler.sol
│       │   └── AttestationRegistry.invariant.t.sol
│       └── utils/BaseTest.sol
├── services/
│   └── api/
│       ├── pyproject.toml
│       ├── uv.lock
│       ├── Dockerfile
│       ├── alembic.ini
│       ├── migrations/
│       │   └── versions/
│       ├── src/attest_api/
│       │   ├── __init__.py
│       │   ├── main.py             # FastAPI app factory
│       │   ├── settings.py         # pydantic-settings
│       │   ├── logging.py
│       │   ├── db.py               # async engine/session
│       │   ├── models.py           # SQLAlchemy models
│       │   ├── schemas.py          # Pydantic response/request models
│       │   ├── chain/
│       │   │   ├── abi.py          # loads packages/abi JSON
│       │   │   ├── client.py       # AsyncWeb3 factory, retry/backoff
│       │   │   └── decode.py       # log decoding helpers
│       │   ├── indexer/
│       │   │   ├── loop.py         # run_forever()
│       │   │   ├── process.py      # apply_logs(), rollback()
│       │   │   └── reorg.py
│       │   ├── routers/
│       │   │   ├── health.py
│       │   │   ├── attestations.py
│       │   │   ├── issuers.py
│       │   │   ├── stats.py
│       │   │   ├── auth.py
│       │   │   └── pin.py
│       │   ├── services/
│       │   │   ├── pinata.py
│       │   │   ├── siwe_auth.py
│       │   │   └── quota.py
│       │   └── security/
│       │       ├── ratelimit.py
│       │       └── headers.py
│       └── tests/
│           ├── conftest.py         # anvil fixture, db fixture, deployed contract
│           ├── unit/
│           ├── integration/
│           └── fixtures/
├── apps/
│   └── web/
│       ├── package.json
│       ├── pnpm-lock.yaml
│       ├── next.config.ts          # security headers + CSP
│       ├── tsconfig.json
│       ├── tailwind.config.ts
│       ├── postcss.config.mjs
│       ├── vitest.config.ts
│       ├── playwright.config.ts
│       ├── wagmi.config.ts         # @wagmi/cli: ABI codegen
│       ├── .env.example
│       ├── public/
│       ├── e2e/
│       ├── src/
│       │   ├── app/
│       │   │   ├── layout.tsx
│       │   │   ├── page.tsx                  # Verify
│       │   │   ├── a/[id]/page.tsx           # Attestation detail
│       │   │   ├── issue/page.tsx
│       │   │   ├── issuer/[address]/page.tsx
│       │   │   ├── explore/page.tsx
│       │   │   ├── about/page.tsx
│       │   │   ├── terms/page.tsx
│       │   │   └── privacy/page.tsx
│       │   ├── components/
│       │   │   ├── FileDropzone.tsx
│       │   │   ├── HashProgress.tsx
│       │   │   ├── AttestationCard.tsx
│       │   │   ├── StatusBadge.tsx
│       │   │   ├── IssuerBadge.tsx
│       │   │   ├── TxButton.tsx
│       │   │   ├── ConnectGate.tsx
│       │   │   └── ErrorBoundary.tsx
│       │   ├── lib/
│       │   │   ├── chains.ts
│       │   │   ├── config.ts               # zod-validated env
│       │   │   ├── hash/
│       │   │   │   ├── hash.worker.ts
│       │   │   │   └── hashFile.ts
│       │   │   ├── registry/
│       │   │   │   ├── client.ts           # viem public client
│       │   │   │   ├── read.ts             # verify, getAttestation, etc.
│       │   │   │   ├── status.ts           # status derivation
│       │   │   │   └── cid.ts              # bytes <-> string CID
│       │   │   ├── api/
│       │   │   │   ├── client.ts
│       │   │   │   └── auth.ts             # SIWE flow
│       │   │   └── format.ts
│       │   ├── generated.ts                # wagmi codegen output (committed)
│       │   └── providers.tsx
│       └── tests/
│           ├── unit/
│           └── component/
└── scripts/
    ├── scaffold.ps1                # Appendix A
    ├── sync-abi.sh
    ├── e2e-local.sh
    └── check-env.sh                # prints which env vars are set (never values)
```

### 5.2 Root files

**`.gitignore`**
```gitignore
# secrets
.env
.env.*
!.env.example
*.keystore
keystores/
# foundry
contracts/out/
contracts/cache/
contracts/broadcast/*/31337/
contracts/broadcast/**/dry-run/
contracts/lib/
# node
node_modules/
.next/
apps/web/.vercel/
apps/web/test-results/
apps/web/playwright-report/
coverage/
# python
__pycache__/
.venv/
.pytest_cache/
.mypy_cache/
.ruff_cache/
*.sqlite3
# os/editor
.DS_Store
Thumbs.db
.idea/
.vscode/*
!.vscode/extensions.json
```
> `contracts/lib/` is ignored only if you manage dependencies as git submodules via `forge install` (submodule metadata lives in `.gitmodules`, which IS committed). Keep `.gitmodules` tracked.

**`.env.example`** (names only; copy to `.env`, never commit `.env`)
```env
# ---------- Chain / RPC ----------
CHAIN_ID=84532
BASE_SEPOLIA_RPC_URL=
BASE_RPC_URL=
ETHERSCAN_API_KEY=

# ---------- Deployment (keys go in a Foundry keystore, NOT here) ----------
DEPLOYER_ADDRESS=
OWNER_ADDRESS=
# Safety latch for mainnet scripts. Leave EMPTY except for a human-run mainnet deploy.
CONFIRM_MAINNET=

# ---------- Contract (filled after deploy) ----------
REGISTRY_ADDRESS=
REGISTRY_DEPLOY_BLOCK=

# ---------- API service ----------
DATABASE_URL=postgresql+asyncpg://attest:attest@localhost:5432/attest
RPC_URL=
CONFIRMATIONS=10
INDEXER_BATCH_BLOCKS=2000
INDEXER_POLL_SECONDS=4
CORS_ALLOWED_ORIGINS=http://localhost:3000
JWT_SECRET=
JWT_TTL_MINUTES=30
SIWE_DOMAIN=localhost:3000
PINATA_JWT=
PIN_MAX_BYTES=10485760
PIN_DAILY_BYTES_PER_ADDRESS=52428800
SENTRY_DSN=

# ---------- Web (public values only!) ----------
NEXT_PUBLIC_CHAIN_ID=84532
NEXT_PUBLIC_RPC_URL=
NEXT_PUBLIC_REGISTRY_ADDRESS=
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
NEXT_PUBLIC_IPFS_GATEWAYS=https://ipfs.io/ipfs/,https://dweb.link/ipfs/
NEXT_PUBLIC_EXPLORER_URL=https://sepolia.basescan.org
NEXT_PUBLIC_E2E=
```
> Anything prefixed `NEXT_PUBLIC_` is shipped to every visitor's browser. It MUST NOT hold secrets. `NEXT_PUBLIC_RPC_URL` should be a key restricted by domain/origin at the RPC provider.

**`Makefile`**
```makefile
SHELL := /bin/bash
.PHONY: install anvil deploy-local abi test test-contracts test-api test-web e2e lint fmt dev db

install:
	cd contracts && forge install OpenZeppelin/openzeppelin-contracts@v5.1.0 foundry-rs/forge-std
	cd services/api && uv sync
	cd apps/web && pnpm install

anvil:
	anvil --chain-id 31337 --block-time 1

deploy-local:
	cd contracts && forge script script/Deploy.s.sol:Deploy \
	  --rpc-url http://127.0.0.1:8545 \
	  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
	  --broadcast -vvv
# ^ Anvil's PUBLIC default dev key. Local chain only. Never use it anywhere else.

abi:
	cd contracts && forge build
	mkdir -p packages/abi
	jq '.abi' contracts/out/AttestationRegistry.sol/AttestationRegistry.json > packages/abi/AttestationRegistry.abi.json
	cd apps/web && pnpm wagmi generate

db:
	docker compose up -d postgres

test-contracts:
	cd contracts && forge test -vvv

test-api:
	cd services/api && uv run pytest -q

test-web:
	cd apps/web && pnpm vitest run

test: test-contracts test-api test-web

e2e:
	bash scripts/e2e-local.sh

lint:
	cd contracts && forge fmt --check
	cd services/api && uv run ruff check . && uv run mypy --strict src
	cd apps/web && pnpm lint && pnpm tsc --noEmit

fmt:
	cd contracts && forge fmt
	cd services/api && uv run ruff format .
	cd apps/web && pnpm prettier --write .

dev:
	@echo "Run in 3 terminals: 'make anvil', 'make db && cd services/api && uv run uvicorn attest_api.main:app --reload', 'cd apps/web && pnpm dev'"
```
> If `forge install` rejects or requires flags (e.g. `--no-commit` was removed/renamed in newer Foundry), follow the installed version's `forge install --help`.

**`docker-compose.yml`**
```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_USER: attest
      POSTGRES_PASSWORD: attest   # local dev only
      POSTGRES_DB: attest
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U attest"]
      interval: 5s
      retries: 10
volumes:
  pgdata: {}
```

**`contracts/foundry.toml`**
```toml
[profile.default]
src = "src"
out = "out"
libs = ["lib"]
solc_version = "0.8.24"
evm_version = "cancun"
optimizer = true
optimizer_runs = 200
bytecode_hash = "none"
cbor_metadata = false
fs_permissions = [{ access = "read-write", path = "../deployments" }]

[fuzz]
runs = 1000

[invariant]
runs = 256
depth = 64
fail_on_revert = false

[fmt]
line_length = 100
tab_width = 4

[rpc_endpoints]
base_sepolia = "${BASE_SEPOLIA_RPC_URL}"
base = "${BASE_RPC_URL}"

[etherscan]
base_sepolia = { key = "${ETHERSCAN_API_KEY}", chain = 84532 }
base = { key = "${ETHERSCAN_API_KEY}", chain = 8453 }
```
> `bytecode_hash = "none"` and `cbor_metadata = false` make verification reproducible. If Etherscan verification fails for Base, check the installed Foundry version's docs for the Etherscan V2 / chain-id verification flags.

**`contracts/remappings.txt`**
```
@openzeppelin/=lib/openzeppelin-contracts/
forge-std/=lib/forge-std/src/
```

---

## 6. Smart contract specification

**Contract:** `AttestationRegistry` · Solidity `0.8.24` · License MIT
**Inheritance:** `IAttestationRegistry`, `Ownable2Step` (OpenZeppelin v5). **No** proxy, **no** `selfdestruct`, **no** `payable` functions, **no** `receive`/`fallback`, **no** delegatecall, **no** external calls to other contracts (P0).

### 6.1 Design rules
1. Append-only: an attestation's `issuer`, `contentHash`, `timestamp`, `cid`, and `supersedes` never change after creation.
2. The only mutations to an existing record are: `revokedAt` (set once) and `supersededBy` (set once).
3. The owner can ONLY toggle the verified-issuer flag. The owner cannot create, edit, revoke, or delete anyone's attestation.
4. No loops over unbounded storage in state-changing functions. Views that return lists are paginated.
5. Contract never holds ETH. A direct ETH transfer MUST revert (no receive/fallback).

### 6.2 Constants
```
MAX_CID_LENGTH   = 100   // bytes (CIDv0 = 34, CIDv1 sha2-256 = 36)
MAX_NAME_LENGTH  = 64    // bytes
MAX_URL_LENGTH   = 200   // bytes
MAX_PAGE_SIZE    = 100   // for idsByHash pagination
```

### 6.3 Interface (`src/interfaces/IAttestationRegistry.sol`), authoritative

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IAttestationRegistry {
    // ---------- Types ----------
    struct Attestation {
        address issuer;       // wallet that registered it
        uint64 timestamp;     // block.timestamp at creation
        uint64 revokedAt;     // 0 = not revoked
        bytes32 contentHash;  // SHA-256 of the raw file bytes
        uint256 supersedes;   // id this attestation replaces (0 = none)
        uint256 supersededBy; // id that replaced this one (0 = none)
        bytes cid;            // raw CID bytes; may be empty
    }

    struct Profile {
        string name;
        string url;
    }

    // ---------- Events ----------
    event Attested(
        uint256 indexed id,
        address indexed issuer,
        bytes32 indexed contentHash,
        bytes cid,
        uint256 supersedes,
        uint64 timestamp
    );
    event Revoked(uint256 indexed id, address indexed issuer, bytes reasonCid, uint64 timestamp);
    event ProfileSet(address indexed issuer, string name, string url);
    event IssuerVerificationSet(address indexed issuer, bool verified);

    // ---------- Errors ----------
    error ZeroHash();
    error CidTooLong(uint256 length);
    error NameTooLong(uint256 length);
    error UrlTooLong(uint256 length);
    error AlreadyAttested(uint256 existingId);
    error UnknownAttestation(uint256 id);
    error NotIssuer(address caller, address issuer);
    error AlreadyRevoked(uint256 id);
    error AlreadySuperseded(uint256 id);
    error InvalidSupersede(uint256 id);
    error PageTooLarge(uint256 limit);

    // ---------- Writes ----------
    function attest(bytes32 contentHash, bytes calldata cid, uint256 supersedesId)
        external
        returns (uint256 id);

    function revoke(uint256 id, bytes calldata reasonCid) external;

    function setProfile(string calldata name, string calldata url) external;

    /// @dev onlyOwner. The ONLY privileged action.
    function setVerifiedIssuer(address issuer, bool verified) external;

    // ---------- Reads ----------
    function getAttestation(uint256 id) external view returns (Attestation memory);
    function attestationCount() external view returns (uint256);
    function idsByHashCount(bytes32 contentHash) external view returns (uint256);
    function idsByHash(bytes32 contentHash, uint256 offset, uint256 limit)
        external
        view
        returns (uint256[] memory);
    function activeIdOf(address issuer, bytes32 contentHash) external view returns (uint256);
    function profileOf(address issuer) external view returns (Profile memory);
    function isVerifiedIssuer(address issuer) external view returns (bool);
}
```

### 6.4 Storage layout
```
uint256 private _nextId = 1;                                         // ids start at 1; 0 means "none"
mapping(uint256 => Attestation) private _attestations;
mapping(bytes32 => uint256[]) private _idsByHash;
mapping(address => mapping(bytes32 => uint256)) private _activeId;   // issuer+hash -> id (0 if none/revoked)
mapping(address => Profile) private _profiles;
mapping(address => bool) private _verified;
```

### 6.5 Function behavior (exact rules)

| Function | Preconditions (revert with) | Effects | Event |
| :--- | :--- | :--- | :--- |
| `attest(hash, cid, supersedesId)` | `hash != 0` (`ZeroHash`); `cid.length <= MAX_CID_LENGTH` (`CidTooLong`); `_activeId[msg.sender][hash] == 0` (`AlreadyAttested(existingId)`); if `supersedesId != 0`: record exists (`InvalidSupersede`), `issuer == msg.sender` (`InvalidSupersede`), `supersededBy == 0` (`AlreadySuperseded`), not revoked (`InvalidSupersede`) | `id = _nextId++`; store record with `timestamp = uint64(block.timestamp)`; push to `_idsByHash[hash]`; set `_activeId`; if superseding, set old `supersededBy = id` | `Attested` |
| `revoke(id, reasonCid)` | exists (`UnknownAttestation`); `msg.sender == issuer` (`NotIssuer`); `revokedAt == 0` (`AlreadyRevoked`); `reasonCid.length <= MAX_CID_LENGTH` (`CidTooLong`) | `revokedAt = uint64(block.timestamp)`; clear `_activeId[issuer][hash]` only if it equals `id` | `Revoked` |
| `setProfile(name, url)` | name length `<= 64` (`NameTooLong`); url length `<= 200` (`UrlTooLong`) | overwrite caller's profile | `ProfileSet` |
| `setVerifiedIssuer(addr, v)` | `onlyOwner` | set flag | `IssuerVerificationSet` |
| `getAttestation(id)` | exists (`UnknownAttestation`) | none | none |
| `idsByHash(hash, offset, limit)` | `limit <= MAX_PAGE_SIZE` (`PageTooLarge`) | returns slice; empty array if `offset >= length` | none |

**Edge decisions (do not change without updating tests):**
- A superseded attestation stays valid history; status is *derived* (Section 8.4), not stored.
- After `revoke`, the same issuer MAY attest the same hash again (it gets a new id).
- Revoking an old superseded attestation is allowed (issuer may want to mark an old version as withdrawn).
- Supersede target may have a different `contentHash` (that is the normal case: v2 of a file).
- `timestamp` is miner/sequencer-provided time: documented as approximate in Limitations.

### 6.6 Security properties (each MUST have a test or invariant, see Section 11)
- SP1. Only the issuer can revoke their attestation.
- SP2. The owner cannot modify or remove attestations.
- SP3. Immutable fields never change after creation.
- SP4. `revokedAt` and `supersededBy` can each be set at most once and never cleared.
- SP5. `_activeId` always points to an existing, non-revoked attestation owned by that issuer with that hash, or is 0.
- SP6. ids are dense, sequential, never reused.
- SP7. Contract balance is always 0; plain ETH sends revert.
- SP8. Ownership transfer is two-step (Ownable2Step).

### 6.7 Deployment script spec (`script/Deploy.s.sol`)
- Reads `OWNER_ADDRESS` from env; **reverts if zero address**.
- Reverts on `block.chainid == 8453` unless `vm.envOr("CONFIRM_MAINNET", "") == "yes"`.
- Deploys, then writes `../deployments/<chainId>.json`:
```json
{
  "chainId": 84532,
  "address": "0x...",
  "deployBlock": 0,
  "txHash": "0x...",
  "owner": "0x...",
  "solc": "0.8.24",
  "gitCommit": "<sha>",
  "verified": false,
  "explorerUrl": ""
}
```
- Prints the address and `--verify` follow-up commands. Never prints keys.

### 6.8 P1 additions (do NOT build until P0 is complete and green)

**A. EIP-712 relayed attestation (`attestBySig`)**
- Domain: `name = "AttestRegistry"`, `version = "1"`, `chainId`, `verifyingContract`.
- Typed data: `Attest(address issuer,bytes32 contentHash,bytes32 cidHash,uint256 supersedesId,uint256 nonce,uint256 deadline)` where `cidHash = keccak256(cid)`.
- `attestBySig(address issuer, bytes32 contentHash, bytes cid, uint256 supersedesId, uint256 deadline, bytes signature)`:
  `block.timestamp <= deadline`; nonce is `nonces[issuer]` and is incremented on use; signature verified with OpenZeppelin `SignatureChecker.isValidSignatureNow` (supports EOAs and ERC-1271 smart wallets such as Safe). Record's `issuer` is the signer, not `msg.sender`.
- Extra tests: expired deadline, wrong signer, replay with used nonce, wrong chainId (fork domain), tampered fields, ERC-1271 mock wallet.

**B. Merkle batch attestation**
- `attestBatch(bytes32 root, uint32 leafCount, bytes cid)` returns `batchId` (separate id space, `_nextBatchId`).
- `isInBatch(uint256 batchId, bytes32 contentHash, bytes32[] proof) view returns (bool)` using OpenZeppelin `MerkleProof`.
- Leaf format (must match `@openzeppelin/merkle-tree` StandardMerkleTree with leaf type `["bytes32"]`): `leaf = keccak256(bytes.concat(keccak256(abi.encode(contentHash))))`.
- Batches support revoke by issuer; events `BatchAttested`, `BatchRevoked`.

---

## 7. Backend specification (Python / FastAPI)

**Purpose:** index chain events into Postgres, expose a fast read API, authenticate issuers with Sign-In with Ethereum (SIWE), and proxy uploads to IPFS without ever exposing the Pinata JWT.
**The backend NEVER holds a private key and NEVER sends transactions.**

### 7.1 Stack
Python 3.12 · FastAPI · Uvicorn · Pydantic v2 + pydantic-settings · SQLAlchemy 2 (async) + asyncpg · Alembic · web3.py (`AsyncWeb3`) · httpx · slowapi (rate limiting) · structlog · `siwe` (or `eth-account` + manual EIP-4361 parsing) · PyJWT · multiformats (CID decoding) · pytest, pytest-asyncio, respx · ruff · mypy (`--strict`) · uv for dependency management.

### 7.2 Settings (`settings.py`)
All config from env via `pydantic-settings`. App MUST fail fast at startup if any of these are missing or malformed: `DATABASE_URL`, `RPC_URL`, `CHAIN_ID`, `REGISTRY_ADDRESS` (checksum-validated), `REGISTRY_DEPLOY_BLOCK`, `JWT_SECRET` (min 32 chars), `CORS_ALLOWED_ORIGINS`, `SIWE_DOMAIN`. `PINATA_JWT` is optional; if absent, `/v1/pin` returns 503 `pinning_disabled`.

### 7.3 Database schema (Alembic migration `0001_init`)

```sql
CREATE TABLE chain_state (
  chain_id              BIGINT PRIMARY KEY,
  last_processed_block  BIGINT NOT NULL,
  last_processed_hash   TEXT   NOT NULL,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE block_hashes (          -- ring buffer of the last 128 processed blocks
  chain_id     BIGINT NOT NULL,
  block_number BIGINT NOT NULL,
  block_hash   TEXT   NOT NULL,
  PRIMARY KEY (chain_id, block_number)
);

CREATE TABLE attestations (
  chain_id          BIGINT  NOT NULL,
  id                BIGINT  NOT NULL,
  issuer            TEXT    NOT NULL,      -- lowercase 0x...
  content_hash      TEXT    NOT NULL,      -- lowercase 0x + 64 hex
  cid_hex           TEXT    NOT NULL DEFAULT '',   -- raw bytes hex, '' if none
  cid               TEXT,                  -- decoded string CID, NULL if empty/undecodable
  supersedes        BIGINT,
  superseded_by     BIGINT,
  created_ts        TIMESTAMPTZ NOT NULL,
  created_block     BIGINT  NOT NULL,
  tx_hash           TEXT    NOT NULL,
  log_index         INT     NOT NULL,
  revoked_ts        TIMESTAMPTZ,
  revoke_reason_cid TEXT,
  revoked_block     BIGINT,
  PRIMARY KEY (chain_id, id),
  UNIQUE (chain_id, tx_hash, log_index)
);
CREATE INDEX ix_att_hash   ON attestations (chain_id, content_hash);
CREATE INDEX ix_att_issuer ON attestations (chain_id, issuer, id DESC);
CREATE INDEX ix_att_block  ON attestations (chain_id, created_block);

CREATE TABLE issuers (
  chain_id      BIGINT NOT NULL,
  address       TEXT   NOT NULL,
  name          TEXT   NOT NULL DEFAULT '',
  url           TEXT   NOT NULL DEFAULT '',
  verified      BOOLEAN NOT NULL DEFAULT FALSE,
  updated_block BIGINT NOT NULL,
  PRIMARY KEY (chain_id, address)
);

CREATE TABLE auth_nonces (
  nonce       TEXT PRIMARY KEY,
  expires_at  TIMESTAMPTZ NOT NULL,
  used        BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE pin_usage (
  address  TEXT NOT NULL,
  day      DATE NOT NULL,
  bytes    BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (address, day)
);
```
Rules: addresses and hashes are stored **lowercase**; the API returns EIP-55 checksummed addresses. SQLite MAY be used for unit tests only; integration tests and production use Postgres.

### 7.4 Indexer algorithm (`indexer/loop.py`, `process.py`, `reorg.py`)

Constants from settings: `CONFIRMATIONS` (default 10), `INDEXER_BATCH_BLOCKS` (default 2000), `INDEXER_POLL_SECONDS` (default 4).

```
on startup:
  state = load chain_state(chain_id)
  if none: start_block = REGISTRY_DEPLOY_BLOCK - 1, hash = ""
loop forever:
  head   = rpc.eth_blockNumber()
  safe   = head - CONFIRMATIONS
  if state.last_processed_block >= safe: sleep(POLL); continue
  # 1. reorg check on the last processed block
  if stored_hash(state.last) != rpc.getBlock(state.last).hash:
      rollback_to_common_ancestor()      # walk back through block_hashes until hashes match
      continue
  # 2. fetch a bounded range
  from = state.last + 1
  to   = min(from + BATCH - 1, safe)
  logs = rpc.getLogs(address=REGISTRY, fromBlock=from, toBlock=to)   # all 4 event types
  # 3. apply in ONE DB transaction
  begin
    for log in sorted(logs by (blockNumber, logIndex)): apply(log)
    insert block_hashes for each block in [from..to]  (fetch hashes; prune > 128 old)
    update chain_state(last_processed_block = to, last_processed_hash = hash(to))
  commit
  on RPC error: exponential backoff (1s,2s,4s,... max 60s) + jitter; never crash the process
```

**`apply(log)` rules (all idempotent via UNIQUE keys / upsert):**
| Event | Action |
| :--- | :--- |
| `Attested` | Insert row. Decode `cid_hex`; try multiformats `CID.decode(bytes).encode()` into `cid`; on failure leave `cid` NULL. If `supersedes != 0`, set `superseded_by = id` on the old row. |
| `Revoked` | Set `revoked_ts`, `revoke_reason_cid`, `revoked_block` on the row. |
| `ProfileSet` | Upsert issuer name/url. |
| `IssuerVerificationSet` | Upsert issuer `verified`. |

**Rollback:** delete rows with `created_block > ancestor` from `attestations`; for `Revoked`/`ProfileSet`/`IssuerVerificationSet` effects, the simplest correct approach is to **truncate derived state at the ancestor and replay from `ancestor + 1`**: (a) delete `attestations` where `created_block > ancestor`; (b) null the revoke columns where `revoked_block > ancestor`; (c) reset `superseded_by` for rows whose superseding attestation was deleted; (d) delete `issuers` rows whose only update was after the ancestor, otherwise recompute by replay. Then set `chain_state` to the ancestor and let the loop replay. Because of `CONFIRMATIONS`, rollbacks should be rare; they MUST still be tested (A-I3).

**Lag metric:** `lag_blocks = head - last_processed_block`. `/readyz` returns 503 if `lag_blocks > CONFIRMATIONS + 50`.

### 7.5 API contract (all under `/v1`, JSON, camelCase)

Common conventions: addresses are EIP-55 strings; hashes are `0x` + 64 lowercase hex; ids are returned as **strings** (avoid JS number issues); timestamps ISO-8601 UTC; errors use the format in 7.6.

**`GET /healthz`** → `200 {"status":"ok"}` (process alive).
**`GET /readyz`** → `200 {"status":"ready","chainId":84532,"headBlock":123,"lastProcessedBlock":118,"lagBlocks":5}` or `503` if DB down or lag too high.

**`GET /v1/attestations?hash=&issuer=&status=&limit=50&beforeId=`**
- `hash` (optional, validated), `issuer` (optional, validated), `status` in `active|revoked|superseded` (optional), `limit` 1-100, `beforeId` keyset cursor (returns ids `< beforeId`).
- Response:
```json
{
  "items": [
    {
      "chainId": 84532,
      "id": "12",
      "issuer": "0xAbC...",
      "issuerProfile": { "name": "Acme Univ", "url": "https://acme.edu", "verified": true },
      "contentHash": "0x...",
      "cid": "bafy...",
      "status": "active",
      "supersedes": null,
      "supersededBy": null,
      "createdAt": "2026-12-09T10:00:00Z",
      "createdBlock": 123,
      "txHash": "0x...",
      "revokedAt": null,
      "revokeReasonCid": null
    }
  ],
  "nextBeforeId": "11"
}
```
`status` derivation (single shared function; same rule in the web app): `revoked` if `revokedAt` set, else `superseded` if `supersededBy` set, else `active`.

**`GET /v1/attestations/{id}`** → one item or `404 not_found`.
**`GET /v1/hashes/{hash}`** → `{ "hash":"0x..", "items":[...] }` (all attestations for that hash, verified issuers first, then newest).
**`GET /v1/issuers/{address}`** → profile + counts `{ "address", "name", "url", "verified", "totals": {"attested": n, "active": n, "revoked": n} }`.
**`GET /v1/stats`** → `{ "attestations": n, "issuers": n, "verifiedIssuers": n, "lastProcessedBlock": n }`. Cached 30 s.

**Auth (SIWE / EIP-4361)**
- `POST /v1/auth/nonce` → `{ "nonce": "<16+ random chars>", "expiresAt": "..." }` (stored in `auth_nonces`, TTL 5 min).
- `POST /v1/auth/verify` body `{ "message": "<EIP-4361 string>", "signature": "0x..." }`.
  Server MUST verify: signature recovers `address`; `domain == SIWE_DOMAIN`; `chainId == CHAIN_ID`; nonce exists, unexpired, unused (mark used atomically); `issuedAt` within 5 min; `expirationTime` if present not past. Returns `{ "token": "<JWT>", "address": "0x..", "expiresAt": "..." }`.
  JWT: HS256, claims `sub=address`, `iat`, `exp` (30 min), `aud="attest-api"`. Reject any token without `aud`.

**`POST /v1/pin`** (multipart `file`; header `Authorization: Bearer <JWT>`)
- Enforce: JWT valid; size `<= PIN_MAX_BYTES` (10 MiB default; read the stream with a hard cutoff, do not trust `Content-Length`); per-address daily quota `PIN_DAILY_BYTES_PER_ADDRESS`; per-address rate limit 10/hour; content-type allowlist (`application/pdf`, `image/png`, `image/jpeg`, `text/plain`, `application/json`, `application/zip`, `application/octet-stream`); reject empty files.
- Forward to Pinata with `Authorization: Bearer ${PINATA_JWT}` using the upload endpoint documented by Pinata at implementation time (the legacy `pinFileToIPFS` route or the newer v3 uploads route; verify current docs). Set `pinataMetadata.name` to the SHA-256 hex, not the original filename (avoid leaking filenames).
- Response `201 { "cid": "bafy...", "size": 12345, "sha256": "0x..." }`. The server computes SHA-256 of the received bytes and returns it so the client can confirm it matches its local hash. If mismatch, the client MUST abort.
- Log only address, size, cid. Never log file content or the JWT.

### 7.6 Error format
```json
{ "error": { "code": "invalid_hash", "message": "contentHash must be 0x + 64 hex chars", "requestId": "..." } }
```
Codes: `invalid_hash`, `invalid_address`, `not_found`, `unauthorized`, `rate_limited`, `quota_exceeded`, `payload_too_large`, `unsupported_media_type`, `pinning_disabled`, `upstream_error`, `internal_error`. Never leak stack traces or upstream response bodies. Every response carries `X-Request-ID`.

### 7.7 Security requirements (backend)
- CORS: exact-origin allowlist from env; no wildcard; `allow_credentials=False` (token goes in the Authorization header).
- Rate limits (per IP unless stated): reads 120/min; `/auth/*` 20/min; `/pin` 10/hour per address and 30/day per IP. In-memory limiter is acceptable for one instance; multi-instance requires Redis (documented in RUNBOOK).
- Request body cap enforced in middleware (default 11 MiB for `/pin`, 64 KiB elsewhere).
- Security headers on all responses: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` on auth/pin.
- SQL only through SQLAlchemy bound parameters. No string-built queries.
- Dependency audit in CI (`pip-audit` or `uv pip audit`).
- The container runs as a non-root user; image has no shell tools beyond what is needed.

### 7.8 Dockerfile (reference)
```dockerfile
FROM python:3.12-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN pip install --no-cache-dir uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY src ./src
COPY ../../packages/abi ./abi
RUN useradd -m app && chown -R app /app
USER app
EXPOSE 8000
CMD ["uv","run","uvicorn","attest_api.main:app","--host","0.0.0.0","--port","8000"]
```
> The indexer runs inside the same process as a startup background task (`lifespan`) guarded by a flag `RUN_INDEXER=true`, so you can also run it as a separate worker (`python -m attest_api.indexer.loop`) in production. Fix the `COPY ../../packages/abi` line to match your Docker build context (build from the repo root with `-f services/api/Dockerfile`).

---

## 8. Frontend specification (Next.js / TypeScript)

### 8.1 Stack
Next.js (App Router, latest stable) · React · TypeScript `strict` · Tailwind CSS · viem · wagmi + `@tanstack/react-query` · RainbowKit · `@wagmi/cli` (ABI codegen from Foundry output) · `@noble/hashes` (SHA-256) · `multiformats` (CID) · `zod` (env + API response validation) · Vitest + Testing Library · Playwright · ESLint + Prettier.

### 8.2 Routes
| Route | Wallet? | Backend? | Purpose |
| :--- | :--- | :--- | :--- |
| `/` | no | no | **Verify**: drop file, see results |
| `/a/[id]` | no | optional | Attestation detail; optional compare file; "re-fetch from IPFS and rehash" |
| `/issue` | yes | yes (pin only) | Create attestation; supersede flow |
| `/issuer/[address]` | no (revoke button needs wallet) | yes | Issuer profile + history; revoke |
| `/explore` | no | yes | Latest attestations (hidden with a notice if API is down) |
| `/about` | no | no | What an attestation does and does not prove; how to verify independently |
| `/terms`, `/privacy` | no | no | Legal pages (Section 9.5) |

### 8.3 Hashing (`lib/hash`)
- Runs in a **Web Worker** (`hash.worker.ts`) so large files do not freeze the page.
- Reads the file in 4 MiB chunks via `file.slice(...).arrayBuffer()`, feeding `@noble/hashes/sha256` incrementally (`create().update(chunk)`); posts `{type:'progress', loaded, total}` messages at most every 100 ms; ends with `{type:'done', hash}` where `hash = '0x' + hex`.
- Hard limit **500 MiB** (configurable); larger files show a clear error before hashing starts.
- The file bytes MUST NOT be uploaded anywhere on the Verify path. A test (W-U5 / E2E-1) asserts no network request carries the file.
- `hashFile(file, onProgress, signal)` supports cancellation via `AbortSignal`.
- Known-answer tests: empty file → `0xe3b0c442...b855`; the ASCII string `abc` → `0xba7816bf...15ad`.

### 8.4 Verification logic (`lib/registry`)
```ts
type AttestationStatus = 'active' | 'superseded' | 'revoked';

function deriveStatus(a: { revokedAt: bigint; supersededBy: bigint }): AttestationStatus {
  if (a.revokedAt !== 0n) return 'revoked';
  if (a.supersededBy !== 0n) return 'superseded';
  return 'active';
}
```
`verifyHash(hash)`:
1. `count = idsByHashCount(hash)`; if `0` → result `not_registered`.
2. Page through `idsByHash(hash, offset, 50)` up to a cap of 200 ids (show "and N more" beyond that).
3. `multicall` `getAttestation` for each id; then `profileOf` and `isVerifiedIssuer` for each distinct issuer.
4. Sort: verified issuer first, then `active` before `superseded` before `revoked`, then newest first.
5. Return `{ kind: 'registered', items }`.

**Result UI copy (exact):**
| State | Headline | Color | Subtext |
| :--- | :--- | :--- | :--- |
| active, verified issuer | "Verified: matches a registered file" | green | "Registered by **{name}** (verified issuer) on {date}." |
| active, unverified issuer | "Registered by an unverified issuer" | amber | "This file's fingerprint was registered by {address}. Anyone can register files; check that you trust this issuer." |
| superseded | "Superseded by a newer version" | amber | Link to `/a/{supersededBy}` |
| revoked | "Revoked by the issuer" | red | Show reason CID link if present |
| none | "Not registered" | gray | "No record of this exact file. Even a one-byte change produces a different fingerprint." |

**Detail page compare modes** (`/a/[id]`): (1) drop a file and compare its hash to `contentHash` → "Match" / "Mismatch"; (2) "Fetch from IPFS and rehash": try each gateway in order with a 15 s timeout and 50 MiB cap, hash locally, compare. If the fetched bytes' hash differs from `contentHash`, show a red **"IPFS content does not match the registered hash"** warning. This check does not rely on the gateway being honest.

### 8.5 Wallet and writes
- Single chain from `NEXT_PUBLIC_CHAIN_ID`. If the wallet is on another chain, show a "Switch network" button; never send a tx on the wrong chain.
- Flow for `attest`: `simulateContract` → show gas estimate and exact data (hash, CID) → `writeContract` → wait for receipt with a 2-confirmation default → parse the `Attested` log for the id → link to `/a/{id}`.
- Duplicate guard: before sending, call `activeIdOf(address, hash)`; if non-zero show "You already registered this file (#N)" with link.
- Revoke: confirm dialog stating "This cannot be undone. The record stays visible as revoked."
- Never ask for or store a private key. Never use `eth_sign`. Use only SIWE (EIP-4361 `personal_sign`) for the pin proxy.
- Transaction errors are mapped to human text (user rejected, insufficient funds, contract custom errors via viem `decodeErrorResult`).

### 8.6 Environment validation (`lib/config.ts`)
`zod`-validate all `NEXT_PUBLIC_*` at build time and runtime; throw a clear error if missing. `NEXT_PUBLIC_E2E` MUST be empty in production builds; add a build-time assertion that fails the build if `NODE_ENV=production` and `NEXT_PUBLIC_E2E` is set.

### 8.7 Security headers (`next.config.ts`)
Set on all routes:
- `Content-Security-Policy`: `default-src 'self'; script-src 'self' 'nonce-<per-request>'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' <API origin> <RPC origin> https://*.walletconnect.com https://*.walletconnect.org wss://*.walletconnect.com wss://*.walletconnect.org <IPFS gateway origins>; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`. Start strict, then loosen only what the wallet modal demonstrably needs; record each loosening in `DECISIONS.md`.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security` (via host).

### 8.8 UX requirements
- Responsive from 360 px wide. Keyboard-accessible dropzone (button fallback). Visible focus states. Color is never the only status signal (icon + text).
- WCAG 2.1 AA contrast. `aria-live` region for hashing progress and results.
- Every hash and address is copyable and truncated with full value on hover/long-press; every tx hash links to the explorer.
- Empty, loading, error, and offline states for every data-driven view. No raw error objects in the UI.
- QR code on the detail page for the `/a/{id}` link (client-side generation, no external service).

---

## 9. Cross-cutting requirements

### 9.1 Security (summary; full list in `docs/THREAT_MODEL.md`)
| Threat | Mitigation |
| :--- | :--- |
| Issuer impersonation | UI labels issuers "unverified" by default; verified badge only via owner multisig; address always shown |
| Malicious/garbage attestation | Documented: proves existence, not truth; unverified label |
| Backend compromise | Verify path reads chain directly; backend holds no keys; JWT only authorizes pinning |
| Pin abuse (free storage / illegal content) | SIWE-gated, quotas, size cap, type allowlist, takedown procedure, abuse contact in `SECURITY.md` |
| XSS via issuer profile name/url | Render as text; `url` only if scheme is `https:` (validated client-side before rendering a link); `rel="noopener noreferrer nofollow"` |
| Phishing look-alike profile names | Always show shortened address next to the name |
| Hash leakage of low-entropy files | Warning on Issue page; P2 salted mode |
| Owner key compromise | Owner is a Safe multisig on mainnet; owner can only toggle badges; `Ownable2Step` |
| Reorgs breaking the index | Confirmations + block-hash check + tested rollback |
| RPC provider outage | Fallback RPC list in the web client (viem `fallback` transport); indexer retry/backoff |
| Dependency supply chain | Lockfiles; Dependabot; `pnpm audit` and `pip-audit` in CI; no install scripts from unknown packages |

### 9.2 Privacy
- Files hashed on the Verify path never leave the browser. No analytics that capture file names or hashes. If analytics are added, they must be cookieless and exclude page query strings.
- On-chain data is public and permanent: issuers are told this before signing (checkbox on Issue page: "I understand this record is public and cannot be deleted").
- Pinned files are public on IPFS. The Issue page states this next to the pin toggle. Encryption before pinning is P2.

### 9.3 Observability
- API: structured JSON logs (structlog) with request id; metrics endpoint optional; Sentry optional.
- Alerts (UptimeRobot or equivalent): `/readyz` failing; indexer lag > 60 blocks for 10 min; 5xx rate spike.

### 9.4 Performance targets
- Verify result visible < 2 s after hashing completes (typical RPC).
- Hash throughput on a mid laptop: ≥ 50 MB/s in the worker (measure; if lower, evaluate `hash-wasm`).
- API p95 < 200 ms for list endpoints with 100k rows.
- Lighthouse performance ≥ 90 on `/` (mobile profile).

### 9.5 Legal and policy pages (draft content; have counsel review before mainnet launch)
- **About/Limitations:** reproduce the table in 1.5; state that the service is provided as-is, that attestations are public and permanent, and that the maintainers do not verify issuer claims except for verified-issuer badges.
- **Terms:** no warranty; no legal advice; prohibited content (illegal material, malware, personal data of others without consent); right to unpin content and hide records from the indexed UI (the chain record itself cannot be removed).
- **Privacy:** what the backend logs (IP for rate limiting, addresses for pin quotas), retention (30 days), no sale of data.
- **Verified-issuer policy:** documented criteria (domain ownership proof, e.g. a DNS TXT record or file at `/.well-known/attest.json` containing the address), review process, removal criteria.
- **`SECURITY.md`:** private disclosure email, 90-day coordinated disclosure, scope list.

---

## 10. Step-by-step build guide

Each milestone lists **Tasks**, **Commands**, and **Acceptance criteria (AC)**. Do not advance until every AC passes. Commit after each task.

### M0: Scaffold and tooling (1-2 h)

**Tasks**
1. Create the folder and repo:
   ```powershell
   mkdir "c:\Users\Administrator\Blockchain Projects\attest-registry"
   cd "c:\Users\Administrator\Blockchain Projects\attest-registry"
   git init -b main
   ```
2. Run the scaffold script from Appendix A (creates every directory and empty placeholder file in Section 5.1).
3. Write root files: `.gitignore`, `.env.example`, `Makefile`, `docker-compose.yml`, `LICENSE` (MIT), `SECURITY.md`, `README.md` (stub), `.editorconfig`.
4. Contracts project (WSL shell, inside `contracts/`):
   ```bash
   forge init --force            # flags like --no-git/--no-commit vary by version; goal = Foundry project, no nested git repo
   forge install OpenZeppelin/openzeppelin-contracts@v5.1.0
   forge install foundry-rs/forge-std
   ```
   Replace generated `foundry.toml` and `remappings.txt` with Section 5.2. Delete the sample `Counter` files.
5. API project (inside `services/api/`):
   ```bash
   uv init --package --name attest-api
   uv add fastapi "uvicorn[standard]" pydantic-settings "sqlalchemy[asyncio]" asyncpg alembic web3 httpx slowapi structlog siwe pyjwt multiformats python-multipart
   uv add --dev pytest pytest-asyncio pytest-cov respx ruff mypy pip-audit
   ```
   Set package name/layout to `src/attest_api/`.
6. Web project (repo root):
   ```bash
   pnpm create next-app@latest apps/web --ts --tailwind --eslint --app --src-dir --use-pnpm --import-alias "@/*"
   cd apps/web
   pnpm add viem wagmi @tanstack/react-query @rainbow-me/rainbowkit @noble/hashes multiformats zod qrcode
   pnpm add -D @wagmi/cli vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom jsdom @playwright/test prettier
   pnpm exec playwright install --with-deps chromium
   ```
7. Add the three CI workflow files (Section 12) with a trivial passing job each.
8. Write `scripts/check-env.sh` that, for each name in `.env.example`, prints `NAME: set` or `NAME: MISSING` (never values).

**AC**
- `make lint` runs (even if mostly empty) without tooling errors.
- `forge build`, `uv run pytest -q`, `pnpm vitest run` each run and pass (zero tests is OK at this stage; add one placeholder test each so the runners are proven).
- `git status` shows no `.env` and `git check-ignore -v .env` prints the matching rule.
- First commit pushed to a **private** GitHub repo; CI is green.

---

### M1: Contract P0 + unit tests (4-6 h)

**Tasks**
1. Create `src/interfaces/IAttestationRegistry.sol` exactly as in Section 6.3.
2. Implement `src/AttestationRegistry.sol` per Sections 6.1-6.5. Add NatSpec (`@notice`, `@param`, `@dev` for revert reasons) on every external function.
3. Create `test/utils/BaseTest.sol` with actors (`alice`, `bob`, `carol`, `owner`), `deal`/`makeAddr` helpers, and helper `_attest(address who, bytes32 h)`.
4. Write all unit tests in Section 11.2 (IDs C-U1..C-U33) in `test/AttestationRegistry.t.sol`. Tests assert exact custom errors with `vm.expectRevert(abi.encodeWithSelector(...))` and exact events with `vm.expectEmit`.
5. `forge fmt`, then `forge snapshot` to create `.gas-snapshot`.

**Commands**
```bash
cd contracts
forge build --sizes
forge test -vvv
forge coverage --report summary
```

**AC**
- All unit tests pass.
- Line coverage ≥ 95% and branch coverage ≥ 90% on `src/AttestationRegistry.sol`.
- No compiler warnings. Runtime bytecode size is well under 24 KB.
- A reviewer can map every row in Section 6.5 and every SP in Section 6.6 to at least one test (add a `docs/TRACEABILITY.md` table: requirement -> test name).

---

### M2: Fuzz, invariants, static analysis (3-5 h)

**Tasks**
1. Fuzz tests (Section 11.3) in `test/AttestationRegistry.fuzz.t.sol`.
2. Invariant suite (Section 11.4): `Handler.sol` + `AttestationRegistry.invariant.t.sol`.
3. Slither: create `slither.config.json`:
   ```json
   { "filter_paths": "lib|test|script", "detectors_to_exclude": "" }
   ```
   Run `slither . --config-file slither.config.json`. Fix or justify every finding in `docs/SLITHER_TRIAGE.md` (finding, severity, decision, reason).
4. (Recommended) Echidna property tests mirroring invariants I1-I4; `echidna.yaml` with `testLimit: 100000`.
5. `forge snapshot` and commit; add `forge snapshot --check --tolerance 5` to CI.
6. Write the first full draft of `docs/THREAT_MODEL.md` (assets, actors, trust boundaries, per-function abuse cases, mitigations).

**AC**
- `forge test` green with `[fuzz] runs = 1000` and the invariant config in Section 5.2. Run once locally with `FOUNDRY_FUZZ_RUNS=10000` and `FOUNDRY_INVARIANT_RUNS=1000`; still green.
- Slither: zero unresolved High/Medium; Low/Info triaged.
- Mutation sanity check (manual): temporarily break three rules (remove the issuer check in `revoke`; allow `supersededBy` overwrite; skip `_activeId` clearing) and confirm at least one test or invariant fails for each. Revert the changes. Record results in `docs/TRACEABILITY.md`.

---

### M3: Deploy local + testnet, ABI sync (1-2 h)

**Tasks**
1. Write `script/Deploy.s.sol` per Section 6.7 and `script/SetVerifiedIssuer.s.sol` (reads `REGISTRY_ADDRESS`, `ISSUER`, `VERIFIED`; broadcast by the owner account).
2. Local deploy:
   ```bash
   make anvil            # terminal 1
   make deploy-local     # terminal 2; writes deployments/31337.json
   ```
3. Create the human-owned deployer keystore (human runs this, not the agent):
   ```bash
   cast wallet import sepolia-dev --interactive      # prompts for key and password locally
   ```
4. Testnet deploy (human provides `BASE_SEPOLIA_RPC_URL`, `ETHERSCAN_API_KEY`, `DEPLOYER_ADDRESS`, `OWNER_ADDRESS` in `.env`):
   ```bash
   cd contracts
   source ../.env
   forge script script/Deploy.s.sol:Deploy \
     --rpc-url base_sepolia \
     --account sepolia-dev --sender "$DEPLOYER_ADDRESS" \
     --broadcast --verify -vvvv
   ```
5. Run `make abi` to regenerate `packages/abi/AttestationRegistry.abi.json` and `apps/web/src/generated.ts`. Commit both.
6. Smoke test on testnet with `cast`:
   ```bash
   cast send $REGISTRY_ADDRESS "attest(bytes32,bytes,uint256)" \
     0x$(printf 'hello' | sha256sum | cut -d' ' -f1) 0x 0 \
     --rpc-url base_sepolia --account sepolia-dev
   cast call $REGISTRY_ADDRESS "attestationCount()(uint256)" --rpc-url base_sepolia
   ```

**AC**
- `deployments/84532.json` exists with real address, block, and tx hash; contract is **verified** on the explorer (source visible).
- The smoke attestation is visible on the explorer and `attestationCount()` returns `1` (or more).
- The ABI file in git matches a fresh `make abi` output (CI will check this).

---

### M4: Backend: database, indexer, read API (6-8 h)

**Tasks (in this order)**
1. `settings.py`, `logging.py`, `db.py`; Alembic config and migration `0001_init` from Section 7.3.
2. `chain/abi.py` (loads `packages/abi`), `chain/client.py` (AsyncWeb3 + retry/backoff), `chain/decode.py` (event topics, CID decode).
3. `indexer/process.py` (`apply_log`), `indexer/reorg.py`, `indexer/loop.py` per Section 7.4.
4. `schemas.py` and routers: `health`, `attestations`, `issuers`, `stats` per Section 7.5. Shared `derive_status`.
5. `security/ratelimit.py`, `security/headers.py`, CORS, request-id middleware, error handler producing Section 7.6 format.
6. `main.py` app factory with `lifespan` starting the indexer when `RUN_INDEXER=true`.
7. Tests: unit (A-U*) first, then integration (A-I*) per Section 11.5.
8. Write `scripts/reconcile.py`: for every id `1..attestationCount()`, compare chain vs DB; prints mismatches and exits non-zero if any.

**Commands**
```bash
make db
cd services/api
uv run alembic upgrade head
RUN_INDEXER=true uv run uvicorn attest_api.main:app --reload
curl -s localhost:8000/readyz
curl -s "localhost:8000/v1/attestations?limit=5"
uv run pytest -q --cov=attest_api --cov-report=term-missing
```

**AC**
- All A-U and A-I tests pass; coverage ≥ 85% on `src/attest_api`, with `indexer/` ≥ 90%.
- Against the **testnet** deployment: index the smoke attestation within `CONFIRMATIONS` blocks of confirming; `reconcile.py` reports zero mismatches.
- `ruff`, `mypy --strict`, and `pip-audit` are clean.
- Killing and restarting the API mid-index resumes with no duplicate rows (A-I6).

---

### M5: Frontend: Verify and Attestation detail (5-7 h)

**Tasks**
1. `lib/config.ts` (zod env), `lib/chains.ts`, `providers.tsx` (wagmi + react-query + RainbowKit), `wagmi.config.ts` using the `foundry` plugin pointing at `../../contracts/out` (or the committed ABI).
2. `lib/hash/*`: worker + `hashFile` + unit tests (known answers, chunk boundaries).
3. `lib/registry/*`: `client.ts` (viem `createPublicClient` with `fallback([http(primary), http(backup)])`), `read.ts` (`verifyHash`, `getAttestationById`), `status.ts`, `cid.ts`.
4. Components: `FileDropzone`, `HashProgress`, `StatusBadge`, `IssuerBadge`, `AttestationCard`, `ErrorBoundary`.
5. Pages: `/` (Verify), `/a/[id]` (detail + both compare modes + QR), `/about`.
6. Security headers + CSP in `next.config.ts`.
7. Unit and component tests (Section 11.6).

**Commands**
```bash
cd apps/web
cp .env.example .env.local     # human fills NEXT_PUBLIC_* values from deployments/84532.json
pnpm dev
pnpm vitest run --coverage
pnpm tsc --noEmit && pnpm lint
```

**AC**
- With **no backend running**, dropping the testnet smoke file (`hello`) shows the correct Verified/unverified state; dropping any other file shows "Not registered".
- DevTools Network tab confirms no request body contains file bytes.
- A 400 MB file hashes without freezing the UI (progress updates; cancel works).
- Unit/component tests pass; `lib/` coverage ≥ 80%.
- Lighthouse (mobile) ≥ 90 performance and ≥ 95 accessibility on `/`.

---

### M6: Frontend: wallet flows, Issue, Issuer, Explore + pinning (6-8 h)

**Tasks**
1. Backend: implement `routers/auth.py`, `services/siwe_auth.py`, `routers/pin.py`, `services/pinata.py`, `services/quota.py` with tests A-U5..A-U9 and A-I11. Add `PINATA_BASE_URL` override for tests.
2. Web: `ConnectGate`, `TxButton`, wrong-network handling, `lib/api/auth.ts` (SIWE via viem's `viem/siwe` helpers or the `siwe` package), `lib/api/client.ts` (zod-validated responses).
3. Pages: `/issue` (hash, optional pin, supersede selector, public/permanent checkbox, simulate then send, success view), `/issuer/[address]` (profile edit for the owner address, history list, revoke with confirm), `/explore` (keyset-paginated list; hides with a notice if API fails).
4. Error mapping for contract custom errors; tx status toasts with explorer links.
5. E2E harness: `scripts/e2e-local.sh`, wagmi **mock connector** enabled only when `NEXT_PUBLIC_E2E=1` (using Anvil's public default key), Playwright specs E2E-1..E2E-8.

**AC**
- On testnet with a real wallet: issue a new attestation, see it on `/a/{id}` (via chain read) and on `/explore` (via indexer) within ~`CONFIRMATIONS` blocks.
- Revoke and supersede flows work and statuses update.
- `pnpm playwright test` passes locally against the local stack (`make e2e`).
- A production build (`pnpm build`) fails if `NEXT_PUBLIC_E2E` is set (assert in a test).

---

### M7: Hardening, docs, legal, monitoring (4-6 h)

**Tasks**
1. Finalize `docs/THREAT_MODEL.md` (include the table in 9.1 and per-component STRIDE notes), `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`, `docs/RUNBOOK.md` (restart, rebuild index from genesis, rotate JWT secret, rotate Pinata key, handle takedown request, RPC failover), `docs/DEPLOYMENTS.md`.
2. Legal/policy pages per 9.5 (placeholders marked **[LEGAL REVIEW]**).
3. CI: add `gitleaks` secret scan, `pnpm audit`, `pip-audit`, dependency review, and ABI-sync check.
4. Monitoring: uptime checks on `/readyz` and the web `/`; alert on lag.
5. Pin-abuse controls tested end to end (quota exhaustion, oversize, wrong type, expired JWT).
6. Final README: what it is, live demo link, screenshots/GIF, architecture diagram, quick start, **explicit limitations section**, security contact.
7. Full dependency freeze and `docs/DECISIONS.md` cleanup.

**AC**
- All CI jobs green on a clean clone.
- `reconcile.py` against the testnet shows zero mismatches after a 24-hour soak that includes at least one forced API restart.
- A second person (or a fresh agent session) follows `README.md` Quick Start on a clean machine and gets the local stack running using only the docs.

---

### M8: Staging E2E, then human-gated mainnet (3-5 h)

**Tasks**
1. Deploy web to Vercel (preview) and API + Postgres to Render/Railway/Fly against **Base Sepolia**. Set env vars in the hosts' secret managers, never in git.
2. Run the Manual QA checklist (Section 11.8) on the live staging URL.
3. Complete the **Pre-mainnet checklist** (Section 13.3). Any unchecked box blocks launch.
4. **Human only:** create the Safe on Base; deploy to Base mainnet with `CONFIRM_MAINNET=yes`; verify the contract; transfer ownership via `transferOwnership` + Safe `acceptOwnership`; update `deployments/8453.json`; set production env; point the domain.
5. Tag `v0.1.0` with release notes; `gh release create v0.1.0 --notes-file docs/RELEASE_NOTES_v0.1.0.md`.
6. Launch label: keep a visible **"Beta"** tag and rate limits for the first weeks.

**AC**
- Mainnet contract verified; owner is the Safe; `deployments/8453.json` committed.
- End-to-end real-world test: issue one attestation from a clean wallet and verify it from a different device/browser with no wallet.
- Rollback plan rehearsed (Section 13.4).

---

## 11. Test guide

### 11.0 Principles
- **Test the spec, not the implementation.** Each test traces to a requirement (US-n, SP-n, a row in 6.5, an endpoint in 7.5).
- **Test failure paths as much as success paths.** Every revert/error code has at least one test.
- **Deterministic.** No test depends on the internet. Pinata and external RPCs are mocked or replaced by Anvil.
- **Fast feedback.** Unit tests < 30 s per package; integration < 3 min; E2E < 10 min.
- Naming: Foundry `test_<Function>_<Behavior>`, `test_Revert_<Function>_<Cause>`, `testFuzz_<Property>`, `invariant_<Property>`. pytest `test_<unit>_<behavior>`. Vitest `describe(unit) > it('does X when Y')`.

### 11.1 Coverage and quality gates (CI blocks merge if unmet)
| Area | Gate |
| :--- | :--- |
| Contract | line ≥ 95%, branch ≥ 90%, all fuzz/invariants green, Slither no unresolved High/Medium, gas snapshot within 5% |
| API | coverage ≥ 85% (indexer ≥ 90%), `mypy --strict`, `ruff`, `pip-audit` clean |
| Web | `lib/` coverage ≥ 80%, `tsc --noEmit`, ESLint, `pnpm audit --audit-level high` clean, Playwright green |
| Repo | `gitleaks` clean, ABI in sync, no `.env` tracked |

**Coverage check script (contracts)** `scripts/check-coverage.sh`:
```bash
#!/usr/bin/env bash
set -euo pipefail
cd contracts
forge coverage --report lcov --no-match-coverage "(script|test|lib)" >/dev/null
awk -F: '
  /^LF:/{lf+=$2} /^LH:/{lh+=$2} /^BRF:/{brf+=$2} /^BRH:/{brh+=$2}
  END{
    lp=(lf?lh*100/lf:100); bp=(brf?brh*100/brf:100);
    printf "lines %.1f%% branches %.1f%%\n", lp, bp;
    if (lp<95 || bp<90) exit 1
  }' lcov.info
```

### 11.2 Contract unit tests (`test/AttestationRegistry.t.sol`)

| ID | Test | Asserts |
| :--- | :--- | :--- |
| C-U1 | `test_Attest_StoresRecord` | issuer, hash, timestamp, cid, supersedes=0, supersededBy=0, revokedAt=0 |
| C-U2 | `test_Attest_EmitsEvent` | exact `Attested` args (use `vm.expectEmit(true,true,true,true)`) |
| C-U3 | `test_Attest_IncrementsIds` | ids 1,2,3; `attestationCount()` matches |
| C-U4 | `test_Attest_AllowsEmptyCid` | stored cid length 0 |
| C-U5 | `test_Attest_SameHashDifferentIssuers` | both succeed; `idsByHashCount == 2`; separate `activeIdOf` |
| C-U6 | `test_Revert_Attest_ZeroHash` | `ZeroHash` |
| C-U7 | `test_Revert_Attest_CidTooLong` | `CidTooLong(101)`; length 100 succeeds |
| C-U8 | `test_Revert_Attest_DuplicateActive` | `AlreadyAttested(existingId)` |
| C-U9 | `test_Attest_AfterRevoke_AllowsNewId` | new id, `activeIdOf` updated |
| C-U10 | `test_Supersede_SetsPointers` | new `supersedes=old`, old `supersededBy=new`, event carries `supersedes` |
| C-U11 | `test_Revert_Supersede_NotOwnerOfTarget` | `InvalidSupersede` |
| C-U12 | `test_Revert_Supersede_UnknownTarget` | `InvalidSupersede` |
| C-U13 | `test_Revert_Supersede_AlreadySuperseded` | `AlreadySuperseded` |
| C-U14 | `test_Revert_Supersede_RevokedTarget` | `InvalidSupersede` |
| C-U15 | `test_Revoke_SetsTimestamp_ClearsActiveId` | `revokedAt == block.timestamp`; `activeIdOf == 0` |
| C-U16 | `test_Revoke_EmitsEvent` | exact `Revoked` args incl. reason CID |
| C-U17 | `test_Revert_Revoke_NotIssuer` | `NotIssuer(caller, issuer)` |
| C-U18 | `test_Revert_Revoke_Unknown` | `UnknownAttestation` (ids 0 and `count+1`) |
| C-U19 | `test_Revert_Revoke_Twice` | `AlreadyRevoked` |
| C-U20 | `test_Revert_Revoke_ReasonTooLong` | `CidTooLong` |
| C-U21 | `test_Revoke_SupersededRecord_Allowed` | succeeds; status derivation: revoked wins |
| C-U22 | `test_SetProfile_StoresAndEmits` | stored + `ProfileSet` |
| C-U23 | `test_Revert_SetProfile_TooLong` | `NameTooLong(65)`, `UrlTooLong(201)`; boundary 64/200 succeed |
| C-U24 | `test_SetProfile_Overwrite` | second call replaces first |
| C-U25 | `test_Revert_SetVerifiedIssuer_NonOwner` | `OwnableUnauthorizedAccount(caller)` |
| C-U26 | `test_SetVerifiedIssuer_Toggle` | set true, then false; events |
| C-U27 | `test_Ownable2Step_RequiresAccept` | pending owner cannot act until `acceptOwnership` |
| C-U28 | `test_IdsByHash_Pagination` | offset/limit slices; offset beyond length returns `[]` |
| C-U29 | `test_Revert_IdsByHash_PageTooLarge` | `PageTooLarge(101)` |
| C-U30 | `test_Revert_GetAttestation_Unknown` | `UnknownAttestation` |
| C-U31 | `test_Revert_SendEth` | plain transfer and call with value both revert; balance stays 0 |
| C-U32 | `test_Owner_CannotAlterAttestation` | owner calling `revoke` gets `NotIssuer`; no other owner write path exists |
| C-U33 | `test_Timestamp_UsesBlockTimestamp` | with `vm.warp`, stored timestamp matches |

### 11.3 Fuzz tests (`*.fuzz.t.sol`) (1000 runs default)
| ID | Property |
| :--- | :--- |
| C-F1 | `testFuzz_Attest_AnyNonZeroHash(bytes32 h)`: succeeds, retrievable by hash, `activeIdOf` set |
| C-F2 | `testFuzz_Attest_CidLengthBoundary(uint8 len)`: `len <= 100` succeeds, else reverts `CidTooLong` (use `bound` and `new bytes(len)`) |
| C-F3 | `testFuzz_Revoke_OnlyIssuer(address caller)`: `vm.assume(caller != issuer)` then revert `NotIssuer` |
| C-F4 | `testFuzz_Profile_LengthBoundaries(uint8 n, uint16 u)`: success iff within limits |
| C-F5 | `testFuzz_IdsByHash_Pagination(uint8 count, uint8 offset, uint8 limit)`: returned slice equals the expected slice of a locally tracked array |
| C-F6 | `testFuzz_Supersede_Chain(uint8 depth)`: each link sets pointers correctly; ends with exactly one non-superseded head |

### 11.4 Invariant tests

**Handler (`invariant/Handler.sol`)**: holds the registry, a fixed set of actors (3 issuers), and the owner. Exposes bounded actions: `attest(actorSeed, hashSeed, cidLen, supersedeSeed)`, `revoke(actorSeed, idSeed)`, `setProfile(...)`, `setVerified(addrSeed, bool)`, `warp(secs)`. Wraps calls in `try/catch` and records **ghost state**: `ghostCount`, `ghostSnapshot[id] = {issuer, hash, timestamp, cidHash, supersedes}`, `ghostRevokedAt[id]`, `ghostSupersededBy[id]`, and a ghost list per hash. Register with `targetContract(address(handler))` and restrict selectors with `targetSelector`.

| ID | Invariant |
| :--- | :--- |
| I1 | `registry.attestationCount() == handler.ghostCount()` and ids `1..count` all exist (SP6) |
| I2 | For every id: `issuer`, `contentHash`, `timestamp`, `cid`, `supersedes` equal the ghost snapshot (SP3) |
| I3 | If `ghostRevokedAt[id] != 0` then on-chain `revokedAt` equals it; once set it never changes or returns to 0 (SP4) |
| I4 | Same for `supersededBy` (SP4) |
| I5 | For every tracked (issuer, hash): `activeIdOf` is 0 or points to an existing, non-revoked attestation with that issuer and hash (SP5) |
| I6 | `idsByHashCount(h) == ghostList[h].length` and the ids match in order |
| I7 | `address(registry).balance == 0` (SP7) |
| I8 | Owner actions never change any attestation record (compare full snapshot after `setVerified` calls) (SP2) |

Run: `forge test --match-path "test/invariant/*" -vvv`. If an invariant fails, minimize the sequence with `-vvvv`, add the sequence as a regression unit test, then fix.

### 11.5 Backend tests

**Fixtures (`tests/conftest.py`)**
- `anvil` (session scope): launches `anvil --port <free> --block-time 0` as a subprocess; waits for RPC; kills on teardown. Chain id 31337.
- `registry`: deploys the contract using the bytecode/ABI from `contracts/out/AttestationRegistry.sol/AttestationRegistry.json` with anvil's default account; returns address + deploy block.
- `db`: spins an isolated Postgres schema per test session (via `docker compose` Postgres or `testcontainers`), runs `alembic upgrade head`, truncates tables between tests.
- `app_client`: `httpx.AsyncClient(app=app)` with settings pointing at anvil/db and `CONFIRMATIONS=0` (overridden per test where needed).
- `mine(n)` helper: `anvil_mine`. `snapshot()/revert()` helpers using `evm_snapshot` / `evm_revert`.
- Pinata mocked with `respx`.

**Unit tests**
| ID | Test |
| :--- | :--- |
| A-U1 | Settings: each missing/invalid required var fails startup with a clear message; short `JWT_SECRET` rejected; invalid checksum address rejected |
| A-U2 | `derive_status` truth table (matches web W-U3 exactly) |
| A-U3 | Validators: hash (length, prefix, uppercase accepted→lowercased, non-hex rejected), address (checksum/lowercase accepted, garbage rejected) |
| A-U4 | CID decode: valid CIDv0, valid CIDv1, empty bytes, random bytes → `None` with no exception |
| A-U5 | SIWE verify: valid passes; wrong domain, wrong chainId, reused nonce, expired nonce, unknown nonce, bad signature, stale `issuedAt`, expired `expirationTime` all rejected with `unauthorized` |
| A-U6 | JWT: valid, expired, wrong `aud`, tampered signature, missing `sub` |
| A-U7 | Quota math: exactly-at-limit allowed, +1 byte rejected; day rollover resets |
| A-U8 | Rate limiter returns `429` with the error format and `Retry-After` |
| A-U9 | Pin: oversize rejected **mid-stream** without buffering whole body; wrong content type `415`; empty file `400`; Pinata 500 → `502 upstream_error` and no upstream body leaked; success returns cid + server-computed sha256 |
| A-U10 | Every error response has the 7.6 shape and `X-Request-ID`; no stack traces |

**Integration tests (anvil + Postgres)**
| ID | Scenario | Expected |
| :--- | :--- | :--- |
| A-I1 | Attest on chain, run indexer | Row exists; `GET /v1/attestations/{id}` matches chain; `GET /v1/hashes/{hash}` lists it |
| A-I2 | Revoke on chain, index | status `revoked`; `revokedAt` + reason CID populated |
| A-I3 | Supersede on chain, index | old `supersededBy` set; statuses correct; filter `status=superseded` returns old only |
| A-I4 | `setProfile` + `setVerifiedIssuer` | issuer table updated; list items show `issuerProfile.verified=true` |
| A-I5 | Process the same block range twice | No duplicate rows (idempotent) |
| A-I6 | Stop mid-way, restart | Resumes from `chain_state`; final DB equals chain; no gaps/duplicates |
| A-I7 | `CONFIRMATIONS=5`, tx mined, 2 more blocks | Not indexed; mine to depth 5 → indexed |
| A-I8 | **Reorg:** snapshot; attest A; index; `evm_revert`; mine; attest B (different hash); run loop | A's row gone, B's row present, `chain_state` consistent, `reconcile` clean |
| A-I9 | 120 attestations, page by `beforeId` with limit 50 | Three pages, no overlaps/missing, strictly descending ids |
| A-I10 | `/readyz`: fresh vs lag > threshold vs DB down | 200 / 503 / 503 with correct JSON |
| A-I11 | SIWE login → `POST /v1/pin` (Pinata mocked) | 201 with cid; usage recorded; second oversized upload blocked by quota |
| A-I12 | CORS | Allowed origin gets header; other origin does not; preflight OK |
| A-I13 | Backfill over a range larger than `INDEXER_BATCH_BLOCKS` | Multiple batches, correct final state |

Commands:
```bash
cd services/api
uv run pytest -q tests/unit
uv run pytest -q tests/integration -x
uv run pytest -q --cov=attest_api --cov-fail-under=85
```

### 11.6 Frontend tests

**Unit (Vitest, `tests/unit`)**
| ID | Test |
| :--- | :--- |
| W-U1 | Hash known answers. Empty input → `0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. ASCII `abc` → `0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` |
| W-U2 | Chunk boundaries: files of 4 MiB − 1, 4 MiB, 4 MiB + 1 and a random 10 MiB blob hash identically to Node's `crypto.createHash('sha256')` |
| W-U3 | `deriveStatus` truth table (revoked beats superseded beats active) |
| W-U4 | Result sorting: verified first, then status order, then newest |
| W-U5 | **Privacy:** spy on `fetch`, `XMLHttpRequest`, `navigator.sendBeacon`, `WebSocket.send`; run Verify flow; assert none is called with the `File`/`Blob`/bytes or the hash in an unexpected place |
| W-U6 | CID bytes↔string round trip for CIDv0 and CIDv1; invalid bytes return `null` |
| W-U7 | Config: missing var throws; invalid address throws; `NEXT_PUBLIC_E2E` set with production flag throws |
| W-U8 | `safeUrl`: allows `https://x.y`; rejects `http:`, `javascript:`, `data:`, `//x.y`, empty |
| W-U9 | Format helpers: address truncation, date formatting, byte sizes |
| W-U10 | Contract error mapping: each custom error → exact human message; unknown error → generic message |
| W-U11 | API response zod schemas reject malformed payloads |

**Component (Vitest + Testing Library, `tests/component`)**
| ID | Test |
| :--- | :--- |
| W-C1 | `FileDropzone`: drop and keyboard (Enter/Space opens picker); rejects > limit with a clear message |
| W-C2 | `StatusBadge`: each status renders icon + text (not color alone) |
| W-C3 | `AttestationCard` renders `name` like `<img src=x onerror=alert(1)>` as inert text; non-https `url` renders no link |
| W-C4 | Verify page states with a mocked read layer: idle, hashing, not registered, registered (verified), registered (unverified), superseded, revoked, RPC error with retry |
| W-C5 | Issue page: disconnected → `ConnectGate`; wrong chain → switch prompt; duplicate guard message; checkbox required before enabling submit |

**E2E (Playwright; local stack via `scripts/e2e-local.sh`)**

`scripts/e2e-local.sh` MUST: start Anvil; deploy to it; write a temporary env with the deployed address; start Postgres (compose); run migrations; start the API with `RUN_INDEXER=true`, `CONFIRMATIONS=0`, Pinata stub URL; start the web app with `NEXT_PUBLIC_E2E=1`; run `pnpm playwright test`; always tear everything down with `trap`. The mock wallet uses Anvil's public default key and is compiled in only when `NEXT_PUBLIC_E2E=1`.

| ID | Flow | Assertions |
| :--- | :--- | :--- |
| E2E-1 | Verify an unregistered file | "Not registered"; no network request body contains the file bytes |
| E2E-2 | Connect mock wallet → Issue a file (with pin) → open `/a/{id}` → Verify same file | Amber "unverified issuer" state; CID shown; tx link present |
| E2E-3 | Run `SetVerifiedIssuer` via `cast` as owner → reload Verify | Green "Verified" with issuer name |
| E2E-4 | Issue v2 superseding v1 | v1 shows "Superseded by #N"; v2 active |
| E2E-5 | Revoke from `/issuer/[address]` | Status "Revoked" everywhere; reason shown |
| E2E-6 | Stop the API process | Verify still works; Explore shows the offline notice, not an error page |
| E2E-7 | Switch wallet to the wrong chain | Issue button replaced by "Switch network"; no tx sent |
| E2E-8 | Quota exceeded (set tiny quota) | Friendly message; no pin; no tx |

Commands:
```bash
cd apps/web
pnpm vitest run --coverage
pnpm playwright test --reporter=list
# from repo root:
make e2e
```

### 11.7 Security and robustness testing
| Check | Tool | Pass criteria |
| :--- | :--- | :--- |
| Static analysis | Slither | No unresolved High/Medium; triage doc |
| Property fuzzing | Echidna (recommended) | I1-I4 hold for ≥ 100k calls |
| Storage review | `forge inspect AttestationRegistry storage-layout` | Matches 6.4; no unexpected slots |
| Secret scanning | `gitleaks` | Zero findings over full history |
| Dependency audit | `pnpm audit`, `pip-audit` | No High/Critical unresolved |
| Web headers | `curl -I` + securityheaders.com | A or better; CSP present |
| DAST baseline (staging only) | OWASP ZAP baseline scan | No High alerts |
| Load (API) | `k6` or `hey`: 50 rps for 2 min on `/v1/attestations` | p95 < 200 ms, 0 5xx; rate limiter returns 429 cleanly when exceeded |
| Chaos (indexer) | Kill API/RPC randomly during a 100-tx run | `reconcile.py` clean afterwards |
| Soak | 24-48 h on staging | No lag growth, no memory growth, `reconcile.py` clean |

### 11.8 Manual QA checklist (run on staging before mainnet)
- [ ] Verify with: PDF, image, 0-byte file, 400 MB file, file renamed (same bytes) → same result.
- [ ] Verify the same file after changing one byte → "Not registered".
- [ ] Open `/a/{id}` from a QR code scanned on a phone.
- [ ] Wallets: MetaMask, Coinbase Wallet, Rainbow (mobile via WalletConnect). Issue, revoke, supersede in each.
- [ ] Reject the transaction in the wallet → friendly message, no stuck UI.
- [ ] Insufficient funds → friendly message.
- [ ] Browsers: Chrome, Firefox, Safari (desktop + iOS), Android Chrome.
- [ ] Offline/flaky network: airplane-mode mid-hash and mid-tx → recoverable UI.
- [ ] Keyboard-only run through Verify and Issue. Screen reader (NVDA or VoiceOver) announces progress and result.
- [ ] Profile name containing HTML/emoji/very long text renders safely and does not break layout.
- [ ] Browser DevTools: no console errors; no requests to unexpected third-party hosts; CSP violations list is empty.
- [ ] Kill the API: Verify still works; restart it: Explore catches up.
- [ ] Take-down drill: unpin a CID; confirm UI still shows the on-chain record without crashing when the IPFS fetch fails.

---

## 12. CI/CD

**`.github/workflows/contracts.yml`**
```yaml
name: contracts
on:
  push: { branches: [main], paths: ["contracts/**", "packages/abi/**", ".github/workflows/contracts.yml"] }
  pull_request: { paths: ["contracts/**", "packages/abi/**"] }
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { submodules: recursive }
      - uses: foundry-rs/foundry-toolchain@v1
      - run: cd contracts && forge fmt --check
      - run: cd contracts && forge build --sizes
      - run: cd contracts && forge test -vvv
      - run: cd contracts && forge snapshot --check --tolerance 5
      - run: bash scripts/check-coverage.sh
      - name: ABI is in sync
        run: |
          cd contracts && forge build && cd ..
          jq '.abi' contracts/out/AttestationRegistry.sol/AttestationRegistry.json > /tmp/abi.json
          diff -u packages/abi/AttestationRegistry.abi.json /tmp/abi.json
  slither:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { submodules: recursive }
      - uses: crytic/slither-action@v0   # pin to the current release tag
        with: { target: contracts/, slither-config: contracts/slither.config.json, fail-on: medium }
```

**`.github/workflows/api.yml`**
```yaml
name: api
on:
  push: { branches: [main], paths: ["services/api/**", "packages/abi/**"] }
  pull_request: { paths: ["services/api/**", "packages/abi/**"] }
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env: { POSTGRES_USER: attest, POSTGRES_PASSWORD: attest, POSTGRES_DB: attest }
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U attest" --health-interval 5s --health-retries 10
    steps:
      - uses: actions/checkout@v4
        with: { submodules: recursive }
      - uses: foundry-rs/foundry-toolchain@v1      # provides anvil
      - run: cd contracts && forge build
      - uses: astral-sh/setup-uv@v5
      - run: cd services/api && uv sync --frozen
      - run: cd services/api && uv run ruff check . && uv run mypy --strict src
      - run: cd services/api && uv run pytest -q --cov=attest_api --cov-fail-under=85
        env: { DATABASE_URL: "postgresql+asyncpg://attest:attest@localhost:5432/attest" }
      - run: cd services/api && uv run pip-audit
```

**`.github/workflows/web.yml`**
```yaml
name: web
on:
  push: { branches: [main], paths: ["apps/web/**", "packages/abi/**"] }
  pull_request: { paths: ["apps/web/**", "packages/abi/**"] }
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { submodules: recursive }
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm, cache-dependency-path: apps/web/pnpm-lock.yaml }
      - run: cd apps/web && pnpm install --frozen-lockfile
      - run: cd apps/web && pnpm lint && pnpm tsc --noEmit
      - run: cd apps/web && pnpm vitest run --coverage
      - run: cd apps/web && pnpm audit --audit-level high
      - run: cd apps/web && pnpm build
  e2e:
    runs-on: ubuntu-latest
    needs: test
    steps:
      - uses: actions/checkout@v4
        with: { submodules: recursive }
      - uses: foundry-rs/foundry-toolchain@v1
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - uses: astral-sh/setup-uv@v5
      - run: bash scripts/e2e-local.sh
```
**Repo-level extras:** a `gitleaks` job (`gitleaks/gitleaks-action`), Dependabot for `npm`, `pip`/`uv`, `github-actions`, and a PR template with the checklist: tests added, docs updated, no secrets, spec section referenced. Branch protection on `main`: require all jobs green and one review.

---

## 13. Deployment and launch

### 13.1 Hosting layout
| Component | Host | Notes |
| :--- | :--- | :--- |
| Web | Vercel | Env: all `NEXT_PUBLIC_*`; custom domain; preview deployments point at testnet only |
| API | Render / Railway / Fly.io | Paid always-on instance (free tiers sleep); env from secret manager; `RUN_INDEXER=true` |
| Postgres | Managed Postgres from the same host | Daily backups; the DB is rebuildable from chain logs |
| RPC | Alchemy/Infura + a second provider as fallback | Origin/domain-restricted key for the browser |
| Ownership | Safe multisig on Base | 2-of-3 minimum for mainnet; signers on separate devices |

### 13.2 Environment promotion
`local (anvil)` → `staging (Base Sepolia, Vercel preview + staging API)` → `production (Base mainnet)`. Each stage has its own env vars, deployment JSON, and database. Never share a database or JWT secret across stages.

### 13.3 Pre-mainnet checklist (every box MUST be ticked)
**Contract**
- [ ] All unit, fuzz, and invariant tests pass at the elevated run counts (10k fuzz / 1k invariant)
- [ ] Coverage gates met; Slither clean; Echidna run recorded
- [ ] `docs/THREAT_MODEL.md` and `docs/LIMITATIONS.md` published
- [ ] Independent review completed or explicitly declined, with the decision stated publicly in the README (e.g. "Reviewed by X on date; scope Y" or "Not independently audited")
- [ ] Source verified on testnet using the exact same compiler settings and commit that will be deployed to mainnet
- [ ] Safe created, signers confirmed, `OWNER_ADDRESS` = Safe address
- [ ] Deployer funded with a small amount only; deployer key in a keystore or hardware wallet

**Backend and web**
- [ ] 24-48 h testnet soak with clean `reconcile.py`
- [ ] Rate limits, quotas, and size caps verified with abuse tests
- [ ] Security headers/CSP verified on the production domain
- [ ] Sentry/uptime/lag alerts firing correctly in a drill
- [ ] Backups restore-tested
- [ ] Legal pages reviewed by counsel (or explicitly marked as not legal advice)
- [ ] `SECURITY.md` contact monitored
- [ ] Beta label and conservative rate limits enabled

### 13.4 Mainnet deployment procedure (human-run)
```bash
# on a clean machine, from a tagged commit
git checkout v0.1.0-rc1 && git status   # must be clean
cd contracts
export CONFIRM_MAINNET=yes
forge script script/Deploy.s.sol:Deploy \
  --rpc-url base --account mainnet-deployer --sender "$DEPLOYER_ADDRESS" \
  --broadcast --verify -vvvv
unset CONFIRM_MAINNET
```
Then: confirm verification on the explorer → (if owner was set to the Safe at construction, no transfer needed; otherwise `transferOwnership(safe)` then Safe `acceptOwnership`) → commit `deployments/8453.json` → set production env vars → deploy API (indexer starts from `REGISTRY_DEPLOY_BLOCK`) → deploy web → issue one real attestation → verify it from another device.

**Rollback / incident plan**
- The contract is immutable. If a critical flaw is found: stop the UI from encouraging new issuance (feature flag/banner), publish an advisory, deploy a **new** registry (v2 address), and have the UI read both with a clear notice. Old records remain valid history.
- API/web bugs: redeploy the previous Vercel/Render release (keep the last 3).
- Index corruption: truncate derived tables and re-index from `REGISTRY_DEPLOY_BLOCK` (runbook has the exact commands).
- Pin abuse: rotate the Pinata key, unpin offending CIDs, tighten quotas, ban abusive addresses at the API layer.
- Secret leak: rotate immediately (Pinata, RPC, Etherscan, JWT secret), invalidate sessions, review logs.

### 13.5 Post-launch (first 30 days)
Weekly review of logs, lag, 429 rates, pin usage; publish the verified-issuer policy; collect feedback; schedule P1 work (EIP-712 relayed attestations, batches).

---

## 14. Definition of done and risk register

### 14.1 Definition of done (v0.1.0)
- [ ] All P0 user stories (US-1..US-8) demonstrably work on mainnet
- [ ] Every quality gate in 11.1 is green in CI on `main`
- [ ] Docs complete: README, ARCHITECTURE, THREAT_MODEL, LIMITATIONS, RUNBOOK, DEPLOYMENTS, DECISIONS, TRACEABILITY
- [ ] Contract verified on the explorer; ownership is a Safe
- [ ] Live URL in the profile README with a screenshot/GIF and the limitations statement
- [ ] A fresh clone can run the whole stack locally from the README in under 30 minutes

### 14.2 Risk register
| Risk | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- |
| Scope creep into P1/P2 before P0 is solid | High | High | Rule 10; tier gates in Section 2 |
| Reorg or RPC flakiness corrupts the index | Medium | Medium | Confirmations, block-hash checks, `reconcile.py`, rebuild-from-genesis runbook |
| Pin proxy abused for free hosting / illegal content | Medium | High | SIWE gate, quotas, type allowlist, takedown process, optional kill switch (`pinning_disabled`) |
| Users over-trust the badge ("verified" ≠ "true") | High | Medium | Prominent limitations copy; careful wording; verified-issuer policy |
| Contract bug discovered after mainnet | Low | High | Small surface, no funds, invariants, review; redeploy-and-migrate plan |
| Library API drift (wagmi, RainbowKit, Foundry flags) | High | Low | Pinned lockfiles; agent logs deviations in DECISIONS.md |
| Solo-maintainer key loss | Low | Medium | Safe with multiple signers; owner can only toggle badges, so loss is recoverable by redeploying |
| Legal exposure from hosted content | Medium | Medium | Terms, abuse contact, no on-chain content, counsel review |
| Time overrun | High | Low | Milestones are independently shippable; testnet-only launch is acceptable |

---

## 15. Appendices

### Appendix A: Scaffold script (`scripts/scaffold.ps1`, run from the project root in PowerShell)

```powershell
$ErrorActionPreference = "Stop"

$dirs = @(
  ".github/workflows","docs","deployments","packages/abi","scripts",
  "contracts/src/interfaces","contracts/script","contracts/test/invariant","contracts/test/utils",
  "services/api/src/attest_api/chain","services/api/src/attest_api/indexer",
  "services/api/src/attest_api/routers","services/api/src/attest_api/services",
  "services/api/src/attest_api/security","services/api/migrations/versions",
  "services/api/tests/unit","services/api/tests/integration","services/api/tests/fixtures",
  "apps/web/public","apps/web/e2e","apps/web/tests/unit","apps/web/tests/component",
  "apps/web/src/app/a/[id]","apps/web/src/app/issue","apps/web/src/app/issuer/[address]",
  "apps/web/src/app/explore","apps/web/src/app/about","apps/web/src/app/terms","apps/web/src/app/privacy",
  "apps/web/src/components","apps/web/src/lib/hash","apps/web/src/lib/registry","apps/web/src/lib/api"
)
$dirs | ForEach-Object { New-Item -ItemType Directory -Force -Path $_ | Out-Null }

$files = @(
  "README.md","LICENSE","SECURITY.md","Makefile","docker-compose.yml",".gitignore",".editorconfig",".env.example",
  ".github/dependabot.yml",".github/pull_request_template.md",
  ".github/workflows/contracts.yml",".github/workflows/api.yml",".github/workflows/web.yml",
  "docs/PRD.md","docs/ARCHITECTURE.md","docs/THREAT_MODEL.md","docs/LIMITATIONS.md","docs/DECISIONS.md",
  "docs/RUNBOOK.md","docs/DEPLOYMENTS.md","docs/TRACEABILITY.md","docs/SLITHER_TRIAGE.md",
  "deployments/.gitkeep","packages/abi/AttestationRegistry.abi.json",
  "contracts/slither.config.json","contracts/echidna.yaml",
  "contracts/src/AttestationRegistry.sol","contracts/src/interfaces/IAttestationRegistry.sol",
  "contracts/script/Deploy.s.sol","contracts/script/SetVerifiedIssuer.s.sol",
  "contracts/test/AttestationRegistry.t.sol","contracts/test/AttestationRegistry.fuzz.t.sol",
  "contracts/test/invariant/Handler.sol","contracts/test/invariant/AttestationRegistry.invariant.t.sol",
  "contracts/test/utils/BaseTest.sol",
  "services/api/Dockerfile","services/api/alembic.ini",
  "services/api/src/attest_api/__init__.py","services/api/src/attest_api/main.py",
  "services/api/src/attest_api/settings.py","services/api/src/attest_api/logging.py",
  "services/api/src/attest_api/db.py","services/api/src/attest_api/models.py","services/api/src/attest_api/schemas.py",
  "services/api/src/attest_api/chain/abi.py","services/api/src/attest_api/chain/client.py","services/api/src/attest_api/chain/decode.py",
  "services/api/src/attest_api/indexer/loop.py","services/api/src/attest_api/indexer/process.py","services/api/src/attest_api/indexer/reorg.py",
  "services/api/src/attest_api/routers/health.py","services/api/src/attest_api/routers/attestations.py",
  "services/api/src/attest_api/routers/issuers.py","services/api/src/attest_api/routers/stats.py",
  "services/api/src/attest_api/routers/auth.py","services/api/src/attest_api/routers/pin.py",
  "services/api/src/attest_api/services/pinata.py","services/api/src/attest_api/services/siwe_auth.py","services/api/src/attest_api/services/quota.py",
  "services/api/src/attest_api/security/ratelimit.py","services/api/src/attest_api/security/headers.py",
  "services/api/tests/conftest.py",
  "apps/web/src/lib/chains.ts","apps/web/src/lib/config.ts","apps/web/src/lib/format.ts",
  "apps/web/src/lib/hash/hash.worker.ts","apps/web/src/lib/hash/hashFile.ts",
  "apps/web/src/lib/registry/client.ts","apps/web/src/lib/registry/read.ts","apps/web/src/lib/registry/status.ts","apps/web/src/lib/registry/cid.ts",
  "apps/web/src/lib/api/client.ts","apps/web/src/lib/api/auth.ts","apps/web/src/providers.tsx",
  "apps/web/src/components/FileDropzone.tsx","apps/web/src/components/HashProgress.tsx",
  "apps/web/src/components/AttestationCard.tsx","apps/web/src/components/StatusBadge.tsx",
  "apps/web/src/components/IssuerBadge.tsx","apps/web/src/components/TxButton.tsx",
  "apps/web/src/components/ConnectGate.tsx","apps/web/src/components/ErrorBoundary.tsx",
  "scripts/sync-abi.sh","scripts/e2e-local.sh","scripts/check-env.sh","scripts/check-coverage.sh","scripts/reconcile.py"
)
$files | ForEach-Object { if (-not (Test-Path $_)) { New-Item -ItemType File -Force -Path $_ | Out-Null } }
Write-Host "Scaffold complete: $($dirs.Count) directories, $($files.Count) files."
```
> `create-next-app`, `forge init`, and `uv init` generate their own files in `apps/web`, `contracts`, and `services/api`; run the scaffold first, then those generators with `--force`/merge behavior, or run the generators first and the scaffold second (the script skips files that already exist).

### Appendix B: Agent kickoff prompt (paste into the build agent)

```text
You are the build agent for the project "Attest Registry". Your single source of truth is
docs/PRD.md (copy of PRD_attest-registry.md). Read Section 0 (Rules) and Section 2 (Scope) first.

Operating mode:
- Work strictly milestone by milestone (M0 -> M8). Do not start a milestone until the previous
  milestone's acceptance criteria pass. Tell me which milestone and task you are on.
- After each task: run the relevant tests/linters, then make one Conventional Commit.
- Build P0 only. Do not implement P1/P2 without my explicit approval.
- Never ask me to paste secrets into chat. I will put secrets in a local .env or a Foundry keystore.
  Never print or commit secret values. Never run mainnet scripts.
- If anything in the PRD is ambiguous or a library API differs from the samples, choose the safest
  option, record it in docs/DECISIONS.md, and continue. Ask me only for human-only actions
  (creating accounts/keys, funding wallets, deploying to testnet/mainnet).
- At the end of each milestone, output: (1) what was built, (2) test results incl. coverage,
  (3) any decisions/deviations, (4) the exact human actions needed next, if any.

Start now with M0.
```

### Appendix C: Human-only actions (the agent cannot do these)
| When | Action |
| :--- | :--- |
| Before M3 | Create RPC (Alchemy/Infura), Etherscan, Pinata (upload-only), WalletConnect accounts; fill `.env` locally |
| Before M3 | Create throwaway testnet deployer wallet; import with `cast wallet import sepolia-dev --interactive`; fund via faucet |
| M3 | Run the testnet deploy command (or approve the agent running it with your keystore password entered locally) |
| M6 | Fill `NEXT_PUBLIC_*` values from `deployments/84532.json` |
| M8 | Create Safe; run mainnet deploy; accept ownership; configure production secrets; point the domain |
| After launch | Rotate every key used during development |

### Appendix D: Glossary
- **Attestation:** an on-chain record binding a file's SHA-256 to an issuer address and time.
- **CID:** Content Identifier; the IPFS address derived from content.
- **Issuer:** the wallet that registered an attestation.
- **Verified issuer:** an issuer flagged by the owner multisig after the documented policy check.
- **Supersede:** link a new attestation as the replacement for an older one by the same issuer.
- **Revoke:** mark an attestation as withdrawn; the record stays visible.
- **SIWE:** Sign-In with Ethereum (EIP-4361), used only to authorize pinning.
- **Reorg:** the chain replacing recent blocks; handled with confirmations and rollback.
- **Invariant test:** a property that must hold after any sequence of calls.

### Appendix E: Leaf and signing formats (reference for P1)
- **Merkle leaf (batch):** `keccak256(bytes.concat(keccak256(abi.encode(contentHash))))`, matching `StandardMerkleTree.of([[hash]], ["bytes32"])` from `@openzeppelin/merkle-tree`.
- **EIP-712 domain:** `{ name: "AttestRegistry", version: "1", chainId, verifyingContract }`.
- **EIP-712 type:** `Attest(address issuer,bytes32 contentHash,bytes32 cidHash,uint256 supersedesId,uint256 nonce,uint256 deadline)`.

*End of document.*
