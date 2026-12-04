"""Security utilities: SSRF-safe HTTP fetching, rate limiting, and security headers."""

from __future__ import annotations

import asyncio
import ipaddress
import socket
import time
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Callable, Awaitable
from urllib.parse import urljoin, urlparse

import httpx
from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

MAX_URL_LENGTH = 2048
MAX_REQUEST_BODY_BYTES = 32 * 1024  # 32 KB max POST body to prevent OOM DoS

BLOCKED_HOSTNAMES = frozenset(
    {
        "localhost",
        "localhost.localdomain",
        "ip6-localhost",
        "ip6-loopback",
        "metadata.google.internal",
        "metadata.goog",
        "metadata",
        "instance-data",
    }
)

BLOCKED_SUFFIXES = (
    ".localhost",
    ".local",
    ".internal",
    ".home.arpa",
    ".localdomain",
)

USER_AGENT = "x402-agent-toolkit/1.0 (+https://x402.org)"


class SSRFError(ValueError):
    """Raised when a URL fails SSRF validation."""


class FetchTooLargeError(ValueError):
    """Raised when an upstream response exceeds the size limit."""


def _is_public_ip(ip_str: str) -> bool:
    """Return True only if ip_str is a globally routable public IP."""
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return False

    # Unwrap IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1)
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped

    return (
        ip.is_global
        and not ip.is_private
        and not ip.is_loopback
        and not ip.is_link_local
        and not ip.is_multicast
        and not ip.is_reserved
        and not ip.is_unspecified
    )


def validate_url_syntax(raw_url: str) -> str:
    """Validate scheme, length, credentials, and hostname syntactically."""
    url = raw_url.strip()
    if not url or len(url) > MAX_URL_LENGTH:
        raise SSRFError("URL is empty or exceeds maximum length (2048 chars).")

    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        raise SSRFError("Only http:// and https:// URLs are allowed.")
    if parsed.username is not None or parsed.password is not None:
        raise SSRFError("URLs with embedded credentials are not allowed.")

    hostname = (parsed.hostname or "").strip().lower().rstrip(".")
    if not hostname:
        raise SSRFError("URL must contain a valid hostname.")
    if hostname in BLOCKED_HOSTNAMES or any(
        hostname.endswith(sfx) for sfx in BLOCKED_SUFFIXES
    ):
        raise SSRFError(f"Access to host '{hostname}' is blocked.")

    # Block raw non-public IP literals immediately (including obfuscated forms parsed by ipaddress)
    try:
        ipaddress.ip_address(hostname)
    except ValueError:
        # Also block pure integer / hex / octal IPv4 obfuscation like http://2130706433
        if hostname.isdigit() or hostname.startswith("0x"):
            raise SSRFError("Numeric/hex IP hostnames are not allowed.")
    else:
        if not _is_public_ip(hostname):
            raise SSRFError("Access to non-public IP addresses is blocked.")

    if parsed.port is not None and parsed.port not in {80, 443, 8080, 8443}:
        raise SSRFError(f"Port {parsed.port} is not allowed (allowed: 80, 443, 8080, 8443).")

    return url


async def resolve_and_validate_host(hostname: str) -> list[str]:
    """Resolve DNS and verify EVERY returned IP is globally routable."""
    try:
        infos = await asyncio.to_thread(
            socket.getaddrinfo, hostname, None, type=socket.SOCK_STREAM
        )
    except socket.gaierror as exc:
        raise SSRFError(f"DNS resolution failed for '{hostname}'.") from exc

    ips: list[str] = []
    for info in infos:
        sockaddr = info[4]
        ip_str = sockaddr[0]
        if not _is_public_ip(ip_str):
            raise SSRFError(
                f"Host '{hostname}' resolves to a non-public IP address and is blocked."
            )
        if ip_str not in ips:
            ips.append(ip_str)

    if not ips:
        raise SSRFError(f"No valid public IP addresses found for '{hostname}'.")
    return ips


@dataclass
class SafeFetchResult:
    requested_url: str
    final_url: str
    status_code: int
    headers: dict[str, str]
    body: bytes
    redirect_chain: list[str]
    resolved_ips: list[str]


async def safe_fetch(
    raw_url: str,
    *,
    max_bytes: int = 2 * 1024 * 1024,
    timeout_seconds: float = 8.0,
    max_redirects: int = 3,
    accept: str = "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
    client: httpx.AsyncClient | None = None,
    skip_dns_check: bool = False,
) -> SafeFetchResult:
    """Fetch a URL with SSRF protection, manual redirect validation, and size/timeout caps."""
    current_url = validate_url_syntax(raw_url)
    redirect_chain: list[str] = []
    last_ips: list[str] = []

    owns_client = client is None
    if client is None:
        client = httpx.AsyncClient(
            follow_redirects=False,
            timeout=httpx.Timeout(timeout_seconds),
            headers={"User-Agent": USER_AGENT, "Accept": accept},
        )

    try:
        for hop in range(max_redirects + 1):
            parsed = urlparse(current_url)
            hostname = (parsed.hostname or "").lower()
            if not skip_dns_check:
                last_ips = await resolve_and_validate_host(hostname)

            async with client.stream(
                "GET",
                current_url,
                headers={"User-Agent": USER_AGENT, "Accept": accept},
            ) as resp:
                if resp.status_code in {301, 302, 303, 307, 308}:
                    location = resp.headers.get("location")
                    if not location:
                        raise SSRFError("Redirect response missing Location header.")
                    if hop >= max_redirects:
                        raise SSRFError(f"Exceeded maximum redirects ({max_redirects}).")
                    next_url = urljoin(current_url, location)
                    current_url = validate_url_syntax(next_url)
                    redirect_chain.append(current_url)
                    continue

                content_length = resp.headers.get("content-length")
                if content_length and content_length.isdigit():
                    if int(content_length) > max_bytes:
                        raise FetchTooLargeError(
                            f"Response Content-Length exceeds {max_bytes} bytes."
                        )

                chunks: list[bytes] = []
                total = 0
                async for chunk in resp.aiter_bytes():
                    total += len(chunk)
                    if total > max_bytes:
                        raise FetchTooLargeError(
                            f"Response body exceeded {max_bytes} bytes limit."
                        )
                    chunks.append(chunk)

                headers = {k.lower(): v for k, v in resp.headers.items()}
                return SafeFetchResult(
                    requested_url=raw_url,
                    final_url=current_url,
                    status_code=resp.status_code,
                    headers=headers,
                    body=b"".join(chunks),
                    redirect_chain=redirect_chain,
                    resolved_ips=last_ips,
                )

        raise SSRFError("Too many redirects.")
    finally:
        if owns_client:
            await client.aclose()


class InMemoryRateLimiter:
    """Simple per-IP sliding-window rate limiter for free public routes."""

    def __init__(self, max_requests: int = 60, window_seconds: float = 60.0) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        bucket = self._hits[key]
        cutoff = now - self.window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            return False
        bucket.append(now)
        # Bound memory in case of many distinct IPs
        if len(self._hits) > 10_000:
            stale_keys = [k for k, q in self._hits.items() if not q or q[-1] < cutoff]
            for k in stale_keys:
                del self._hits[k]
        return True


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach defensive HTTP security headers, global rate limiting, and body size cap."""

    def __init__(
        self,
        app,
        *,
        rate_limiter: InMemoryRateLimiter | None = None,
        max_body_bytes: int = MAX_REQUEST_BODY_BYTES,
    ) -> None:
        super().__init__(app)
        self.rate_limiter = rate_limiter
        self.max_body_bytes = max_body_bytes

    @staticmethod
    def _extract_ip(request: Request) -> str:
        cf_ip = request.headers.get("cf-connecting-ip")
        if cf_ip:
            return cf_ip.strip()
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
        return request.client.host if request.client else "unknown"

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        if self.rate_limiter is not None:
            if not self.rate_limiter.allow(self._extract_ip(request)):
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Rate limit exceeded. Try again shortly."},
                )

        content_length = request.headers.get("content-length")
        if content_length and content_length.isdigit():
            if int(content_length) > self.max_body_bytes:
                return JSONResponse(
                    status_code=413,
                    content={"detail": f"Request body exceeds {self.max_body_bytes} bytes limit."},
                )

        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault(
            "Permissions-Policy", "geolocation=(), microphone=(), camera=()"
        )
        if request.url.path.startswith("/api/"):
            response.headers.setdefault("Cache-Control", "no-store")
        elif request.url.path == "/":
            response.headers.setdefault(
                "Content-Security-Policy",
                "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
            )
        return response
