from __future__ import annotations

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from web3 import Web3


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = Field(min_length=1)
    rpc_url: str = Field(min_length=1)
    chain_id: int = Field(gt=0)
    registry_address: str = Field(min_length=42, max_length=42)
    registry_deploy_block: int = Field(ge=0)
    jwt_secret: str = Field(min_length=32)
    jwt_ttl_minutes: int = Field(default=30, gt=0)
    cors_allowed_origins: str = Field(min_length=1)
    siwe_domain: str = Field(min_length=1)

    confirmations: int = Field(default=10, ge=0)
    indexer_batch_blocks: int = Field(default=2000, gt=0)
    indexer_poll_seconds: float = Field(default=4.0, gt=0)
    run_indexer: bool = Field(default=False)

    pinata_jwt: str | None = Field(default=None)
    pinata_base_url: str = Field(default="https://api.pinata.cloud")
    pin_max_bytes: int = Field(default=10_485_760, gt=0)
    pin_daily_bytes_per_address: int = Field(default=52_428_800, gt=0)

    @field_validator("registry_address")
    @classmethod
    def validate_checksum_address(cls, v: str) -> str:
        if not Web3.is_address(v) or not Web3.is_checksum_address(v):
            raise ValueError("REGISTRY_ADDRESS must be a valid EIP-55 checksummed address")
        return v

    @field_validator("cors_allowed_origins")
    @classmethod
    def validate_cors_origins(cls, v: str) -> str:
        origins = [o.strip() for o in v.split(",") if o.strip()]
        if not origins or "*" in origins:
            raise ValueError("CORS_ALLOWED_ORIGINS must be a non-empty list without '*'")
        return ",".join(origins)

    def allowed_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_allowed_origins.split(",") if o.strip()]
