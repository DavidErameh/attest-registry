from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any


def _find_abi_path() -> Path:
    env_path = os.environ.get("ABI_PATH")
    if env_path:
        return Path(env_path)

    here = Path(__file__).resolve()
    candidates = [
        here.parents[2] / "abi" / "AttestationRegistry.abi.json",
        here.parents[5] / "packages" / "abi" / "AttestationRegistry.abi.json",
        Path("/app/abi/AttestationRegistry.abi.json"),
    ]
    for c in candidates:
        if c.exists():
            return c
    raise FileNotFoundError("AttestationRegistry.abi.json not found")


def load_abi() -> list[dict[str, Any]]:
    path = _find_abi_path()
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise TypeError("ABI JSON must be a list")
    return data
