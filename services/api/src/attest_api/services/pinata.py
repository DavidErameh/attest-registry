from __future__ import annotations

import json

import httpx

from attest_api.errors import ApiError


async def pin_bytes_to_pinata(
    base_url: str,
    pinata_jwt: str,
    data: bytes,
    sha256_hex: str,
    content_type: str,
) -> str:
    url = f"{base_url.rstrip('/')}/pinning/pinFileToIPFS"
    files = {"file": (sha256_hex, data, content_type)}
    form_data = {
        "pinataMetadata": json.dumps({"name": sha256_hex}),
        "pinataOptions": json.dumps({"cidVersion": 1}),
    }
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            res = await client.post(
                url,
                headers={"Authorization": f"Bearer {pinata_jwt}"},
                files=files,
                data=form_data,
            )
    except httpx.HTTPError as exc:
        raise ApiError(502, "upstream_error", "IPFS pinning service unreachable") from exc

    if res.status_code >= 400:
        raise ApiError(502, "upstream_error", "IPFS pinning service failed")

    payload = res.json()
    cid = payload.get("IpfsHash")
    if not isinstance(cid, str) or not cid:
        raise ApiError(502, "upstream_error", "Invalid pinning response")
    return cid
