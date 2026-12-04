"""Security tests: config validation, SSRF defense, redirect blocking, size caps, rate limiting."""

from __future__ import annotations

import httpx
import pytest

from app.config import _validate_facilitator_url, _validate_network, _validate_pay_to
from app.security import (
    FetchTooLargeError,
    InMemoryRateLimiter,
    SSRFError,
    _is_public_ip,
    safe_fetch,
    validate_url_syntax,
)


def test_config_rejects_private_key_as_pay_to():
    fake_privkey = "0x" + "a" * 64
    with pytest.raises(ValueError, match="private key"):
        _validate_pay_to(fake_privkey)


def test_config_rejects_zero_and_invalid_addresses():
    with pytest.raises(ValueError):
        _validate_pay_to("0x0000000000000000000000000000000000000000")
    with pytest.raises(ValueError):
        _validate_pay_to("not-an-address")
    assert _validate_pay_to("0xe7702c3d5918eeab4c4b96ad5c821256ee1cb417") == (
        "0xe7702c3d5918eeab4c4b96ad5c821256ee1cb417"
    )


def test_config_network_and_facilitator_validation():
    assert _validate_network("eip155:8453") == "eip155:8453"
    with pytest.raises(ValueError):
        _validate_network("eip155:1")
    assert _validate_facilitator_url("https://facilitator.payai.network") == (
        "https://facilitator.payai.network"
    )
    with pytest.raises(ValueError):
        _validate_facilitator_url("http://insecure.example.com")


@pytest.mark.parametrize(
    "bad_url",
    [
        "file:///etc/passwd",
        "javascript:alert(1)",
        "ftp://example.com/a",
        "http://localhost/admin",
        "http://127.0.0.1/secret",
        "http://[::1]/secret",
        "http://[::ffff:127.0.0.1]/secret",
        "http://10.0.0.5/internal",
        "http://172.16.0.10/internal",
        "http://192.168.1.1/router",
        "http://169.254.169.254/latest/meta-data/",
        "http://metadata.google.internal/computeMetadata/v1/",
        "http://service.internal/api",
        "http://printer.local/",
        "http://2130706433/",
        "http://0x7f000001/",
        "https://user:pass@example.com/",
        "https://example.com:6379/",
        "https://example.com:22/",
        "",
    ],
)
def test_ssrf_blocks_dangerous_urls(bad_url: str):
    with pytest.raises(SSRFError):
        validate_url_syntax(bad_url)


@pytest.mark.parametrize(
    "ip,expected",
    [
        ("127.0.0.1", False),
        ("10.1.2.3", False),
        ("172.20.0.1", False),
        ("192.168.0.1", False),
        ("169.254.169.254", False),
        ("0.0.0.0", False),
        ("::1", False),
        ("::ffff:127.0.0.1", False),
        ("fc00::1", False),
        ("fe80::1", False),
        ("93.184.216.34", True),
        ("1.1.1.1", True),
    ],
)
def test_public_ip_classifier(ip: str, expected: bool):
    assert _is_public_ip(ip) is expected


@pytest.mark.asyncio
async def test_safe_fetch_blocks_redirect_to_metadata():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            302,
            headers={"location": "http://169.254.169.254/latest/meta-data/"},
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        with pytest.raises(SSRFError):
            await safe_fetch("https://example.com/start", client=client, skip_dns_check=True)


@pytest.mark.asyncio
async def test_safe_fetch_enforces_max_bytes():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=b"x" * 2048)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        with pytest.raises(FetchTooLargeError):
            await safe_fetch(
                "https://example.com/big",
                max_bytes=512,
                client=client,
                skip_dns_check=True,
            )


def test_rate_limiter_enforces_quota():
    rl = InMemoryRateLimiter(max_requests=3, window_seconds=60.0)
    assert rl.allow("1.2.3.4") is True
    assert rl.allow("1.2.3.4") is True
    assert rl.allow("1.2.3.4") is True
    assert rl.allow("1.2.3.4") is False
    assert rl.allow("5.6.7.8") is True
