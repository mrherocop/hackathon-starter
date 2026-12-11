"""
In-memory TTL cache for BriefReady.

Keyed by (session_id + SHA-256(masked_text)).
TTL: 15 minutes, max 200 entries.
Never writes request text to disk or logs.
"""

import hashlib
import time
import threading
from typing import Any, Optional, Tuple
from collections import OrderedDict


class TTLCache:
    """
    Thread-safe TTL cache with bounded size.

    Uses OrderedDict for LRU eviction when capacity is reached.
    """

    def __init__(self, ttl_seconds: int = 900, max_size: int = 200):
        """
        Initialize cache.

        Args:
            ttl_seconds: Time-to-live in seconds (default 15 minutes = 900)
            max_size: Maximum number of entries (default 200)
        """
        self._ttl = ttl_seconds
        self._max_size = max_size
        self._cache: OrderedDict[str, Tuple[float, Any]] = OrderedDict()
        self._lock = threading.RLock()

    def _make_key(self, session_id: str, masked_text: str, ai_opt_in: bool = False) -> str:
        """Create cache key from session_id, masked_text hash, and ai_opt_in flag."""
        text_hash = hashlib.sha256(masked_text.encode("utf-8")).hexdigest()[:32]
        ai_flag = "ai" if ai_opt_in else "rules"
        return f"{session_id}:{text_hash}:{ai_flag}"

    def _is_expired(self, timestamp: float) -> bool:
        """Check if entry is expired."""
        return time.time() - timestamp > self._ttl

    def _evict_expired(self) -> None:
        """Remove all expired entries."""
        now = time.time()
        expired_keys = [
            key for key, (ts, _) in self._cache.items()
            if now - ts > self._ttl
        ]
        for key in expired_keys:
            del self._cache[key]

    def get(self, session_id: str, masked_text: str, ai_opt_in: bool = False) -> Optional[Any]:
        """
        Get value from cache.

        Args:
            session_id: Session identifier
            masked_text: Already masked text
            ai_opt_in: Whether AI enhancement was requested

        Returns:
            Cached value or None if not found/expired
        """
        key = self._make_key(session_id, masked_text, ai_opt_in)

        with self._lock:
            if key not in self._cache:
                return None

            timestamp, value = self._cache[key]
            if self._is_expired(timestamp):
                del self._cache[key]
                return None

            # Move to end (most recently used)
            self._cache.move_to_end(key)
            return value

    def set(self, session_id: str, masked_text: str, value: Any, ai_opt_in: bool = False) -> None:
        """
        Set value in cache.

        Args:
            session_id: Session identifier
            masked_text: Already masked text
            value: Value to cache
            ai_opt_in: Whether AI enhancement was requested
        """
        key = self._make_key(session_id, masked_text, ai_opt_in)

        with self._lock:
            # Evict expired entries first
            self._evict_expired()

            # If at capacity, evict LRU (first item)
            if len(self._cache) >= self._max_size and key not in self._cache:
                self._cache.popitem(last=False)

            # Add/update entry
            self._cache[key] = (time.time(), value)
            self._cache.move_to_end(key)

    def clear(self) -> None:
        """Clear all entries."""
        with self._lock:
            self._cache.clear()

    def __len__(self) -> int:
        """Return current cache size (including potentially expired)."""
        with self._lock:
            return len(self._cache)


# Global cache instance
_cache: Optional[TTLCache] = None
_cache_lock = threading.Lock()


def get_cache() -> TTLCache:
    """Get or create the global cache instance."""
    global _cache
    with _cache_lock:
        if _cache is None:
            _cache = TTLCache()
        return _cache


def cache_get(session_id: str, masked_text: str, ai_opt_in: bool = False) -> Optional[Any]:
    """Convenience function to get from global cache."""
    return get_cache().get(session_id, masked_text, ai_opt_in)


def cache_set(session_id: str, masked_text: str, value: Any, ai_opt_in: bool = False) -> None:
    """Convenience function to set in global cache."""
    get_cache().set(session_id, masked_text, value, ai_opt_in)