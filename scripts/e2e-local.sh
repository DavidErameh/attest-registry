#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PIDS=()
cleanup() {
  for p in "${PIDS[@]:-}"; do
    kill "$p" 2>/dev/null || true
  done
}
trap cleanup EXIT

cd "$ROOT"
anvil --port 8545 --chain-id 31337 >/tmp/anvil.log 2>&1 &
PIDS+=($!)
sleep 2

export OWNER_ADDRESS=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
(cd contracts && forge script script/Deploy.s.sol:Deploy \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --broadcast -vvv >/tmp/deploy.log 2>&1)

REG_ADDR=$(node -e "console.log(JSON.parse(require('fs').readFileSync('deployments/31337.json','utf8')).address)")

export NEXT_PUBLIC_CHAIN_ID=31337
export NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545
export NEXT_PUBLIC_REGISTRY_ADDRESS="$REG_ADDR"
export NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
export NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=e2e-demo
export NEXT_PUBLIC_E2E=1

(cd apps/web && pnpm dev -p 3000 >/tmp/web.log 2>&1) &
PIDS+=($!)
sleep 5

cd apps/web && pnpm playwright test --reporter=list
