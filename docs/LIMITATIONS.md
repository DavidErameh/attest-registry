# Limitations & What an Attestation Proves

| Proves | Does NOT prove |
|---|---|
| This exact byte sequence was registered | That the content is true or accurate |
| By this wallet address | Who controls that address in real life (unless verified issuer) |
| At or before this block timestamp | That it was created at that time (only that it existed by then) |
| It has not been revoked or superseded as of now | Legal validity of any document |

## Technical & Operational Limits
- **Approximate timestamps:** On-chain `timestamp` is `block.timestamp` (sequencer/miner-provided).
- **Tampered vs. never registered:** A one-byte change yields a completely different SHA-256 digest and therefore reports `Not registered`.
- **Public & permanent chain records:** On-chain attestations cannot be deleted; `revoke()` only marks `revokedAt`.
- **Public IPFS pins:** Files pinned via `/v1/pin` are public on IPFS.
- **Single-file size caps:** Browser hashing is capped at 500 MiB; `/v1/pin` defaults to 10 MiB; detail-page IPFS rehash is capped at 50 MiB.
