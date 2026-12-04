"""Integration tests verifying real x402 v2 paywall enforcement on Base Mainnet USDC."""

from __future__ import annotations

import base64
import json

import pytest
from fastapi.testclient import TestClient
from x402.schemas import SettleResponse, SupportedKind, SupportedResponse, VerifyResponse

from app.config import Settings
from app.main import create_app

USER_BASE_WALLET = "0xe7702c3d5918eeab4c4b96ad5c821256ee1cb417"
BASE_MAINNET_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"


class StubFacilitatorClient:
    """Offline facilitator stub implementing the x402 FacilitatorClient protocol."""

    def get_supported(self) -> SupportedResponse:
        return SupportedResponse(
            kinds=[
                SupportedKind(
                    x402_version=2,
                    scheme="exact",
                    network="eip155:8453",
                )
            ],
            extensions=["bazaar"],
            signers={},
        )

    async def verify(self, payload, requirements) -> VerifyResponse:
        return VerifyResponse(is_valid=False, invalid_reason="stub_reject_unverified")

    async def settle(self, payload, requirements) -> SettleResponse:
        return SettleResponse(success=False, error_reason="stub_no_settle")


@pytest.fixture
def x402_client() -> TestClient:
    settings = Settings(
        pay_to_address=USER_BASE_WALLET,
        network="eip155:8453",
        facilitator_url="https://facilitator.payai.network",
        public_base_url="https://toolkit.example.com",
    )
    app = create_app(
        settings=settings,
        facilitator_client=StubFacilitatorClient(),
        enable_x402=True,
        sync_facilitator_on_start=True,
    )
    with TestClient(app) as client:
        yield client


def test_free_endpoints_and_security_headers(x402_client: TestClient):
    r_health = x402_client.get("/health")
    assert r_health.status_code == 200
    assert r_health.json()["pay_to"] == USER_BASE_WALLET
    assert r_health.json()["network"] == "eip155:8453"
    assert r_health.headers["x-content-type-options"] == "nosniff"
    assert r_health.headers["x-frame-options"] == "DENY"
    assert r_health.headers["referrer-policy"] == "no-referrer"

    r_home = x402_client.get("/")
    assert r_home.status_code == 200
    assert USER_BASE_WALLET in r_home.text
    assert "content-security-policy" in r_home.headers

    r_manifest = x402_client.get("/.well-known/x402.json")
    assert r_manifest.status_code == 200
    manifest = r_manifest.json()
    assert manifest["payment"]["payTo"] == USER_BASE_WALLET
    assert manifest["payment"]["network"] == "eip155:8453"
    assert manifest["payment"]["asset"] == BASE_MAINNET_USDC
    assert len(manifest["resources"]) == 3


@pytest.mark.parametrize(
    "path,expected_atomic_amount",
    [
        ("/api/web-to-markdown?url=https://example.com", "2000"),
        ("/api/token-check?address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "5000"),
        ("/api/site-intel?url=https://example.com", "3000"),
    ],
)
def test_paid_endpoints_return_valid_x402_challenge(
    x402_client: TestClient, path: str, expected_atomic_amount: str
):
    resp = x402_client.get(path)
    assert resp.status_code == 402
    assert "payment-required" in resp.headers

    decoded = json.loads(base64.b64decode(resp.headers["payment-required"]).decode("utf-8"))
    assert decoded["x402Version"] == 2
    assert len(decoded["accepts"]) == 1

    req = decoded["accepts"][0]
    assert req["scheme"] == "exact"
    assert req["network"] == "eip155:8453"
    assert req["asset"].lower() == BASE_MAINNET_USDC.lower()
    assert req["payTo"].lower() == USER_BASE_WALLET.lower()
    assert req["amount"] == expected_atomic_amount

    # Confirm Bazaar discovery extension is embedded for automated agent indexing
    assert "bazaar" in (decoded.get("extensions") or {})


def test_forged_payment_header_cannot_bypass_paywall(x402_client: TestClient):
    fake_sig = base64.b64encode(b'{"x402Version":2,"payload":{"forged":true}}').decode()
    resp = x402_client.get(
        "/api/web-to-markdown?url=https://example.com",
        headers={"PAYMENT-SIGNATURE": fake_sig},
    )
    assert resp.status_code == 402


def test_discovery_resources_and_body_size_limit(x402_client: TestClient):
    r_disc = x402_client.get("/discovery/resources")
    assert r_disc.status_code == 200
    assert len(r_disc.json()["items"]) == 3

    r_big = x402_client.post(
        "/api/web-to-markdown",
        content=b"a" * (40 * 1024),
        headers={"content-type": "application/json"},
    )
    assert r_big.status_code == 413
