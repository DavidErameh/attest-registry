# Architecture: Attest Registry

## System Overview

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

## Trust Boundaries
1. **Browser -> Chain (Trustless Verify Path):** `hash.worker.ts` computes SHA-256 in 4 MiB chunks locally. `verifyHash` reads `idsByHashCount`, `idsByHash`, `getAttestation`, `profileOf`, and `isVerifiedIssuer` directly from RPC using a `fallback` transport.
2. **Backend Indexer & Read API (Convenience Cache):** Indexes `Attested`, `Revoked`, `ProfileSet`, and `IssuerVerificationSet` logs with `CONFIRMATIONS` lag and 128-block reorg rollback. Holds zero EVM private keys.
3. **SIWE Auth & Pin Proxy:** Issues short-lived HS256 JWTs (`aud="attest-api"`) after EIP-4361 verification; enforces streaming byte caps, content-type allowlists, and per-address daily quotas before forwarding to Pinata.
