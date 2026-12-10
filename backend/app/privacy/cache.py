"""
In-memory cache for session data.
Pure Python, no network, no disk persistence.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Optional, Any
from datetime import datetime, timedelta
import threading


@dataclass
class CacheEntry:
    value: Any
    expires_at: datetime


class SessionCache:
    """
    Thread-safe in-memory cache with TTL.
    No persistence, no network.
    """
    def __init__(self, default_ttl_seconds: int = 3600):
        self._cache: dict[str, CacheEntry] = {}
        self._lock = threading.RLock()
        self.default_ttl = timedelta(seconds=default_ttl_seconds)

    def set(self, key: str, value: Any, ttl_seconds: Optional[int] = None) -> None:
        """Set a value with optional TTL."""
        ttl = timedelta(seconds=ttl_seconds) if ttl_seconds else self.default_ttl
        with self._lock:
            self._cache[key] = CacheEntry(
                value=value,
                expires_at=datetime.now() + ttl
            )

    def get(self, key: str) -> Optional[Any]:
        """Get a value if not expired."""
        with self._lock:
            entry = self._cache.get(key)
            if entry is None:
                return None
            if datetime.now() > entry.expires_at:
                del self._cache[key]
                return None
            return entry.value

    def delete(self, key: str) -> bool:
        """Delete a key. Returns True if key existed."""
        with self._lock:
            if key in self._cache:
                del self._cache[key]
                return True
            return False

    def clear_expired(self) -> int:
        """Remove all expired entries. Returns count removed."""
        with self._lock:
            now = datetime.now()
            expired_keys = [k for k, v in self._cache.items() if now > v.expires_at]
            for k in expired_keys:
                del self._cache[k]
            return len(expired_keys)

    def clear(self) -> None:
        """Clear all entries."""
        with self._lock:
            self._cache.clear()


# Global cache instance
session_cache = SessionCache()