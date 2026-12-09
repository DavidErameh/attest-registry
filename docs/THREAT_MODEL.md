# Threat Model: Attest Registry

## 1. Assets
- **On-chain attestation integrity:** `Attestation` records (`issuer`, `contentHash`, `timestamp`, `cid`, `supersedes`, `supersededBy`, `revokedAt`).
- **Issuer reputation & verified-issuer badges:** `_verified[issuer]` and `_profiles[issuer]`.
- **Off-chain index & API availability:** Postgres cache of on-chain events, SIWE JWT signing secret, and Pinata upload quota/JWT.
- *(Note: The contract holds **zero ETH** and **zero tokens**.)*

## 2. Actors & Trust Boundaries
- **Verifier (untrusted, anonymous):** Hashes files locally in browser, reads directly from chain RPC. Cannot mutate state.
- **Issuer (untrusted EOA / smart wallet):** Registers, revokes, and supersedes its own attestations; sets its own profile.
- **Owner / Maintainer (trusted multisig on mainnet):** Can ONLY call `setVerifiedIssuer(address, bool)` and `transferOwnership(address)`. Cannot create, edit, revoke, or delete attestations.
- **Backend API & Indexer (semi-trusted convenience layer):** Never holds EVM private keys; holds `PINATA_JWT` and `JWT_SECRET`.

## 3. Summary Matrix (PRD Section 9.1)

| Threat | Mitigation |
|---|---|
| Issuer impersonation | UI labels issuers "unverified" by default; verified badge only via owner multisig; address always shown |
| Malicious/garbage attestation | Documented: proves existence, not truth; unverified label |
| Backend compromise | Verify path reads chain directly; backend holds no keys; JWT only authorizes pinning |
| Pin abuse (free storage / illegal content) | SIWE-gated, quotas, size cap, type allowlist, takedown procedure, abuse contact in `SECURITY.md` |
| XSS via issuer profile name/url | Render as text; `url` only if scheme is `https:` (validated client-side before rendering a link); `rel="noopener noreferrer nofollow"` |
| Phishing look-alike profile names | Always show shortened address next to the name |
| Hash leakage of low-entropy files | Warning on Issue page; P2 salted mode |
| Owner key compromise | Owner is a Safe multisig on mainnet; owner can only toggle badges; `Ownable2Step` |
| Reorgs breaking the index | Confirmations + block-hash check + tested rollback |
| RPC provider outage | Fallback RPC list in the web client (`viem` `fallback` transport); indexer retry/backoff |
| Dependency supply chain | Lockfiles; Dependabot; `pnpm audit` and `pip-audit` in CI |

## 4. Per-Function Abuse Cases (`AttestationRegistry.sol`)
- `attest(contentHash, cid, supersedesId)`:
  - *Abuse:* Spamming `bytes32(0)`, oversized `cid`, duplicate active `(issuer, hash)`, superseding another issuer's record, double-superseding, or superseding a revoked record.
  - *Mitigation:* `ZeroHash`, `CidTooLong`, `AlreadyAttested`, `InvalidSupersede`, `AlreadySuperseded` guards.
- `revoke(id, reasonCid)`:
  - *Abuse:* Non-issuer revoking another's record, double-revoking, oversized `reasonCid`.
  - *Mitigation:* `NotIssuer`, `AlreadyRevoked`, `CidTooLong` guards; clears `_activeId` only when matching `id`.
- `setProfile(name, url)`:
  - *Abuse:* Storage bloat via huge strings or XSS payloads in `name`/`url`.
  - *Mitigation:* On-chain `NameTooLong` (`64`) / `UrlTooLong` (`200`) bounds; client-side `https:` allowlist and text-only rendering.
- `setVerifiedIssuer(issuer, verified)`:
  - *Abuse:* Unauthorized caller granting badges, or single-step accidental ownership loss.
  - *Mitigation:* `onlyOwner` + `Ownable2Step`.
- ETH transfers (`receive`/`fallback`):
  - *Abuse:* Trapping ETH in the registry.
  - *Mitigation:* No `payable` functions, no `receive`/`fallback`; verified by `test_Revert_SendEth` and `invariant_SP7_ZeroEthBalance`.
