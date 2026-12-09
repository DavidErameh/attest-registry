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
