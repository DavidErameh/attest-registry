# Architecture & Implementation Decisions

| Date | Decision | Reason |
|---|---|---|
| 2026-12-09 | Use Windows-native Foundry, `uv`, and `pnpm` (keeping `Makefile` and `scripts/*.sh` for Linux/CI). | Host OS is Windows without WSL2 distro, `docker`, `jq`, or `make`. |
| 2026-12-09 | Enforce P0-only scope per PRD Section 2. | Avoids scope creep into P1/P2 before P0 gates are green. |
| 2026-12-09 | Use `eth_account` + manual EIP-4361 parsing instead of `siwe` package in `siwe_auth.py`. | `siwe==4.4.0` + `abnf==2.9.1` raises `GrammarError` on import; PRD Section 7.1 explicitly permits `eth-account` + manual EIP-4361 parsing. |
