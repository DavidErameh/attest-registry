#!/usr/bin/env bash
set -euo pipefail

cd contracts && forge build && cd ..
mkdir -p packages/abi
node -e '
  const fs = require("fs");
  const artifact = JSON.parse(fs.readFileSync("contracts/out/AttestationRegistry.sol/AttestationRegistry.json", "utf8"));
  fs.writeFileSync("packages/abi/AttestationRegistry.abi.json", JSON.stringify(artifact.abi, null, 2) + "\n");
'
cd apps/web && pnpm wagmi generate
