from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal

from multiformats import CID
from web3 import AsyncWeb3, Web3
from web3.types import LogReceipt


def decode_cid_bytes(raw: bytes) -> str | None:
    if not raw:
        return None
    try:
        cid = CID.decode(raw)
        if cid.version == 0:
            return str(cid)
        return str(cid.encode("base32"))
    except Exception:  # noqa: BLE001
        return None


@dataclass(frozen=True)
class DecodedAttested:
    kind: Literal["Attested"]
    id: int
    issuer: str
    content_hash: str
    cid_hex: str
    cid: str | None
    supersedes: int | None
    timestamp: int
    block_number: int
    tx_hash: str
    log_index: int


@dataclass(frozen=True)
class DecodedRevoked:
    kind: Literal["Revoked"]
    id: int
    issuer: str
    reason_cid: str | None
    timestamp: int
    block_number: int


@dataclass(frozen=True)
class DecodedProfileSet:
    kind: Literal["ProfileSet"]
    issuer: str
    name: str
    url: str
    block_number: int


@dataclass(frozen=True)
class DecodedIssuerVerificationSet:
    kind: Literal["IssuerVerificationSet"]
    issuer: str
    verified: bool
    block_number: int


DecodedEvent = (
    DecodedAttested | DecodedRevoked | DecodedProfileSet | DecodedIssuerVerificationSet
)


class EventDecoder:
    def __init__(self, w3: AsyncWeb3[Any], abi: list[dict[str, Any]], address: str) -> None:
        contract = w3.eth.contract(address=w3.to_checksum_address(address), abi=abi)
        self._events: dict[str, tuple[str, Any]] = {
            str(Web3.to_hex(w3.keccak(text="Attested(uint256,address,bytes32,bytes,uint256,uint64)"))).lower(): (
                "Attested",
                contract.events.Attested(),
            ),
            str(Web3.to_hex(w3.keccak(text="Revoked(uint256,address,bytes,uint64)"))).lower(): (
                "Revoked",
                contract.events.Revoked(),
            ),
            str(Web3.to_hex(w3.keccak(text="ProfileSet(address,string,string)"))).lower(): (
                "ProfileSet",
                contract.events.ProfileSet(),
            ),
            str(Web3.to_hex(w3.keccak(text="IssuerVerificationSet(address,bool)"))).lower(): (
                "IssuerVerificationSet",
                contract.events.IssuerVerificationSet(),
            ),
        }

    def decode_log(self, log: LogReceipt) -> DecodedEvent | None:
        topics = log.get("topics") or []
        if not topics:
            return None
        topic0 = str(Web3.to_hex(topics[0])).lower()
        entry = self._events.get(topic0)
        if entry is None:
            return None

        name, event_obj = entry
        parsed = event_obj.process_log(log)
        args = parsed["args"]
        block_number = int(log["blockNumber"])
        tx_hash = str(Web3.to_hex(log["transactionHash"])).lower()
        log_index = int(log["logIndex"])

        if name == "Attested":
            raw_cid = bytes(args["cid"])
            sup = int(args["supersedes"])
            return DecodedAttested(
                kind="Attested",
                id=int(args["id"]),
                issuer=str(args["issuer"]).lower(),
                content_hash=str(Web3.to_hex(args["contentHash"])).lower(),
                cid_hex=raw_cid.hex() if raw_cid else "",
                cid=decode_cid_bytes(raw_cid),
                supersedes=sup if sup != 0 else None,
                timestamp=int(args["timestamp"]),
                block_number=block_number,
                tx_hash=tx_hash,
                log_index=log_index,
            )
        if name == "Revoked":
            raw_reason = bytes(args["reasonCid"])
            return DecodedRevoked(
                kind="Revoked",
                id=int(args["id"]),
                issuer=str(args["issuer"]).lower(),
                reason_cid=decode_cid_bytes(raw_reason),
                timestamp=int(args["timestamp"]),
                block_number=block_number,
            )
        if name == "ProfileSet":
            return DecodedProfileSet(
                kind="ProfileSet",
                issuer=str(args["issuer"]).lower(),
                name=str(args["name"]),
                url=str(args["url"]),
                block_number=block_number,
            )
        return DecodedIssuerVerificationSet(
            kind="IssuerVerificationSet",
            issuer=str(args["issuer"]).lower(),
            verified=bool(args["verified"]),
            block_number=block_number,
        )
