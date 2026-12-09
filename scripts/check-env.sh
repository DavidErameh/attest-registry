#!/usr/bin/env bash
set -euo pipefail

ENV_FILE="${1:-.env.example}"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE" >&2
  exit 1
fi

while IFS= read -r line; do
  [[ -z "$line" || "$line" =~ ^# ]] && continue
  name="${line%%=*}"
  if [[ -n "${!name:-}" ]]; then
    echo "$name: set"
  else
    echo "$name: MISSING"
  fi
done < "$ENV_FILE"
