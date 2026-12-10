"""
Simple in-process rate limiter for BriefReady.

Per-IP limit: 30 requests/minute by default.
Thread-safe implementation using time-windowed counters.
"""

import time
import threading
from collections import defaultdict
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status


class RateLimiter:
    """
    Sliding window rate limiter.

    Tracks requests per IP in a rolling time window.
    """

    def __init__(self, max_requests: int = 30, window_seconds: int = 60):
        """
        Initialize rate limiter.

        Args:
            max_requests: Maximum requests allowed in the window
            window_seconds: Time window in seconds
        """
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._requests: dict[str, list[float]] = defaultdict(list)
        self._lock = threading.Lock()

    def _get_client_ip(self, request: Request) -> str:
        """Extract client IP from request."""
        # Check for forwarded header (behind proxy)
        forwarded = request.headers.get("X-Forwarded-For")
        if forwarded:
            return forwarded.split(",")[0].strip()

        # Check for real IP header
        real_ip = request.headers.get("X-Real-IP")
        if real_ip:
            return real_ip

        # Fall back to client host
        if request.client:
            return request.client.host

        return "unknown"

    def is_allowed(self, request: Request) -> tuple[bool, dict[str, int]]:
        """
        Check if request is allowed.

        Returns:
            Tuple of (allowed, headers_dict)
            headers_dict contains rate limit info for response headers
        """
        ip = self._get_client_ip(request)
        now = time.time()
        window_start = now - self.window_seconds

        with self._lock:
            # Clean old entries
            self._requests[ip] = [ts for ts in self._requests[ip] if ts > window_start]

            current_count = len(self._requests[ip])

            if current_count >= self.max_requests:
                # Rate limited
                oldest = self._requests[ip][0] if self._requests[ip] else now
                retry_after = int(oldest + self.window_seconds - now) + 1
                return False, {
                    "X-RateLimit-Limit": str(self.max_requests),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(int(now + retry_after)),
                    "Retry-After": str(retry_after),
                }

            # Allow request
            self._requests[ip].append(now)
            remaining = self.max_requests - current_count - 1
            return True, {
                "X-RateLimit-Limit": str(self.max_requests),
                "X-RateLimit-Remaining": str(remaining),
                "X-RateLimit-Reset": str(int(now + self.window_seconds)),
            }


# Global rate limiter instance
_rate_limiter: RateLimiter | None = None
_rate_limiter_lock = threading.Lock()


def get_rate_limiter() -> RateLimiter:
    """Get or create the global rate limiter instance."""
    global _rate_limiter
    with _rate_limiter_lock:
        if _rate_limiter is None:
            _rate_limiter = RateLimiter()
        return _rate_limiter


async def rate_limit_dependency(request: Request) -> None:
    """
    FastAPI dependency for rate limiting.

    Raises HTTPException 429 if rate limited.
    Adds rate limit headers to response via request.state.
    """
    limiter = get_rate_limiter()
    allowed, headers = limiter.is_allowed(request)

    # Store headers for response middleware
    request.state.rate_limit_headers = headers

    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please try again later.",
            headers=headers,
        )