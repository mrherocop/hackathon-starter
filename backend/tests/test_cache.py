"""
Tests for the TTL cache module.
"""

import time
import pytest
from backend.app.privacy.cache import TTLCache, get_cache, cache_get, cache_set


class TestTTLCache:
    """Test cases for the TTLCache class."""

    def test_basic_set_get(self):
        """Test basic set and get operations."""
        cache = TTLCache(ttl_seconds=60, max_size=10)
        cache.set("session1", "masked_text", {"key": "value"})

        result = cache.get("session1", "masked_text")
        assert result == {"key": "value"}

    def test_cache_miss(self):
        """Test cache miss returns None."""
        cache = TTLCache(ttl_seconds=60, max_size=10)
        result = cache.get("session1", "nonexistent")
        assert result is None

    def test_session_isolation(self):
        """Test that different sessions have separate cache entries."""
        cache = TTLCache(ttl_seconds=60, max_size=10)
        cache.set("session1", "same_text", {"data": "session1"})
        cache.set("session2", "same_text", {"data": "session2"})

        result1 = cache.get("session1", "same_text")
        result2 = cache.get("session2", "same_text")

        assert result1 == {"data": "session1"}
        assert result2 == {"data": "session2"}

    def test_different_text_same_session(self):
        """Test different texts in same session are separate entries."""
        cache = TTLCache(ttl_seconds=60, max_size=10)
        cache.set("session1", "text1", {"data": "text1"})
        cache.set("session1", "text2", {"data": "text2"})

        result1 = cache.get("session1", "text1")
        result2 = cache.get("session1", "text2")

        assert result1 == {"data": "text1"}
        assert result2 == {"data": "text2"}

    def test_ttl_expiration(self):
        """Test that entries expire after TTL."""
        cache = TTLCache(ttl_seconds=1, max_size=10)  # 1 second TTL
        cache.set("session1", "text", {"data": "value"})

        # Immediately available
        assert cache.get("session1", "text") == {"data": "value"}

        # Wait for expiration
        time.sleep(1.5)

        # Should be expired
        assert cache.get("session1", "text") is None

    def test_max_size_eviction(self):
        """Test LRU eviction when max size reached."""
        cache = TTLCache(ttl_seconds=60, max_size=3)

        cache.set("session1", "text1", "value1")
        cache.set("session1", "text2", "value2")
        cache.set("session1", "text3", "value3")
        # Cache is now at max_size (3)

        # Add fourth entry - should evict LRU (text1)
        cache.set("session1", "text4", "value4")

        # text1 should be evicted
        assert cache.get("session1", "text1") is None
        # Others should remain
        assert cache.get("session1", "text2") == "value2"
        assert cache.get("session1", "text3") == "value3"
        assert cache.get("session1", "text4") == "value4"

    def test_lru_order_on_access(self):
        """Test that accessing an entry updates LRU order."""
        cache = TTLCache(ttl_seconds=60, max_size=3)

        cache.set("session1", "text1", "value1")
        cache.set("session1", "text2", "value2")
        cache.set("session1", "text3", "value3")

        # Access text1 - makes it MRU
        cache.get("session1", "text1")

        # Add text4 - should evict text2 (now LRU)
        cache.set("session1", "text4", "value4")

        assert cache.get("session1", "text1") == "value1"  # Still there (was accessed)
        assert cache.get("session1", "text2") is None      # Evicted
        assert cache.get("session1", "text3") == "value3"
        assert cache.get("session1", "text4") == "value4"

    def test_clear(self):
        """Test clearing the cache."""
        cache = TTLCache(ttl_seconds=60, max_size=10)
        cache.set("session1", "text", "value")
        cache.clear()

        assert cache.get("session1", "text") is None
        assert len(cache) == 0

    def test_len_includes_expired(self):
        """Test that __len__ includes expired entries (until cleaned)."""
        cache = TTLCache(ttl_seconds=1, max_size=10)
        cache.set("session1", "text", "value")
        assert len(cache) == 1

        time.sleep(1.5)
        # Expired but not yet cleaned
        assert len(cache) == 1

        # Access triggers cleanup
        cache.get("session1", "text")
        assert len(cache) == 0

    def test_update_existing_key(self):
        """Test updating an existing key doesn't increase size."""
        cache = TTLCache(ttl_seconds=60, max_size=2)
        cache.set("session1", "text", "value1")
        cache.set("session1", "text", "value2")  # Update

        assert len(cache) == 1
        assert cache.get("session1", "text") == "value2"


class TestGlobalCacheFunctions:
    """Test the global cache convenience functions."""

    def test_cache_get_set(self):
        """Test global cache_get and cache_set."""
        # Clear first
        get_cache().clear()

        cache_set("session1", "masked_text", {"result": "data"})
        result = cache_get("session1", "masked_text")

        assert result == {"result": "data"}

    def test_global_cache_session_isolation(self):
        """Test global cache respects session isolation."""
        get_cache().clear()

        cache_set("session1", "text", "value1")
        cache_set("session2", "text", "value2")

        assert cache_get("session1", "text") == "value1"
        assert cache_get("session2", "text") == "value2"
        assert cache_get("session3", "text") is None


if __name__ == "__main__":
    pytest.main([__file__, "-v"])