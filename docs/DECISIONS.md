# Architecture & Implementation Decisions

| Date | Decision | Reason |
|---|---|---|
| 2026-12-09 | Use Windows-native Foundry, `uv`, and `pnpm` (keeping `Makefile` and `scripts/*.sh` for Linux/CI). | Host OS is Windows without WSL2 distro, `docker`, `jq`, or `make`. |
| 2026-12-09 | Enforce P0-only scope per PRD Section 2. | Avoids scope creep into P1/P2 before P0 gates are green. |
