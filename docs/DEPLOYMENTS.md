# Deployments

| Environment | Chain ID | Address | Verified | Notes |
|---|---|---|---|---|
| Local Anvil | `31337` | `0x5FbDB2315678afecb367f032d93F642f64180aa3` | n/a | Recorded in `deployments/31337.json` |
| Base Sepolia | `84532` | _pending human keystore deploy_ | No | Deploy with `forge script script/Deploy.s.sol:Deploy --rpc-url base_sepolia --account sepolia-dev --broadcast --verify` |
| Base Mainnet | `8453` | _human-gated_ | No | Requires `CONFIRM_MAINNET=yes`, Safe `OWNER_ADDRESS`, and completed Section 13.3 checklist |
