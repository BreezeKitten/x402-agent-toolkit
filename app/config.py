"""Validated application configuration.

Security notes:
- This service ONLY ever needs a PUBLIC wallet address (PAY_TO_ADDRESS).
- Never store private keys, mnemonics, or signing secrets in this service.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from urllib.parse import urlparse

from dotenv import load_dotenv

load_dotenv()

EVM_ADDRESS_RE = re.compile(r"^0x[a-fA-F0-9]{40}$")
ALLOWED_NETWORKS = frozenset({"eip155:8453", "eip155:84532"})

# Official Circle USDC contract addresses
USDC_CONTRACTS: dict[str, str] = {
    "eip155:8453": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",   # Base Mainnet
    "eip155:84532": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",  # Base Sepolia
}


@dataclass(frozen=True)
class Settings:
    pay_to_address: str
    network: str
    facilitator_url: str
    public_base_url: str
    free_rate_limit_per_min: int = 60
    max_fetch_bytes: int = 2 * 1024 * 1024  # 2 MB cap
    fetch_timeout_seconds: float = 8.0
    max_redirects: int = 3

    @property
    def usdc_asset(self) -> str:
        return USDC_CONTRACTS[self.network]


def _validate_pay_to(addr: str) -> str:
    addr = addr.strip()
    if len(addr) == 66 and addr.startswith("0x"):
        raise ValueError(
            "PAY_TO_ADDRESS looks like a 64-hex private key! "
            "Provide ONLY a 42-char public EVM wallet address."
        )
    if not EVM_ADDRESS_RE.match(addr):
        raise ValueError(
            f"Invalid PAY_TO_ADDRESS '{addr}'. Must be a 42-char 0x EVM address."
        )
    if addr.lower() == "0x0000000000000000000000000000000000000000":
        raise ValueError("PAY_TO_ADDRESS cannot be the zero address.")
    return addr


def _validate_network(network: str) -> str:
    network = network.strip()
    if network not in ALLOWED_NETWORKS:
        raise ValueError(
            f"Unsupported X402_NETWORK '{network}'. Allowed: {sorted(ALLOWED_NETWORKS)}"
        )
    return network


def _validate_facilitator_url(url: str) -> str:
    url = url.strip().rstrip("/")
    parsed = urlparse(url)
    is_local = parsed.hostname in {"localhost", "127.0.0.1"}
    if parsed.scheme != "https" and not (parsed.scheme == "http" and is_local):
        raise ValueError(
            f"FACILITATOR_URL must use https:// (got '{url}')."
        )
    if not parsed.netloc:
        raise ValueError(f"Invalid FACILITATOR_URL '{url}'.")
    return url


def load_settings() -> Settings:
    pay_to = _validate_pay_to(
        os.getenv("PAY_TO_ADDRESS", "0xe7702c3d5918eeab4c4b96ad5c821256ee1cb417")
    )
    network = _validate_network(os.getenv("X402_NETWORK", "eip155:8453"))
    facilitator_url = _validate_facilitator_url(
        os.getenv("FACILITATOR_URL", "https://facilitator.payai.network")
    )
    public_base_url = os.getenv("PUBLIC_BASE_URL", "").strip().rstrip("/")
    rate_limit = max(5, min(600, int(os.getenv("FREE_RATE_LIMIT_PER_MIN", "60"))))

    return Settings(
        pay_to_address=pay_to,
        network=network,
        facilitator_url=facilitator_url,
        public_base_url=public_base_url,
        free_rate_limit_per_min=rate_limit,
    )
