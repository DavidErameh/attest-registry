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
