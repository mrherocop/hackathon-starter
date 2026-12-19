"""
Tests for the PII masker module.
"""

import pytest
from backend.app.privacy.masker import mask, unmask
from backend.app.contracts import Redaction


class TestMasker:
    """Test cases for the mask function."""

    def test_email_masking(self):
        """Test email addresses are masked."""
        text = "Contact me at john.doe@example.com for details."
        masked, redactions = mask(text)

        assert "[EMAIL_1]" in masked
        assert "john.doe@example.com" not in masked
        assert len(redactions) == 1
        assert redactions[0].kind == "email"
        assert redactions[0].placeholder == "[EMAIL_1]"
        # Check offsets in masked text
        assert masked[redactions[0].start:redactions[0].end] == "[EMAIL_1]"

    def test_phone_masking_indian(self):
        """Test Indian phone numbers are masked."""
        text = "Call me at +91 9876543210 or 9876543210"
        masked, redactions = mask(text)

        assert "[PHONE_1]" in masked
        assert "[PHONE_2]" in masked
        assert "9876543210" not in masked
        assert len(redactions) == 2
        for r in redactions:
            assert r.kind == "phone"
            assert masked[r.start:r.end] == r.placeholder

    def test_phone_masking_international(self):
        """Test international phone numbers are masked."""
        text = "US: +1-555-123-4567, UK: +44 20 7946 0958"
        masked, redactions = mask(text)

        assert "[PHONE_1]" in masked
        assert "[PHONE_2]" in masked
        assert len(redactions) == 2

    def test_url_masking(self):
        """Test URLs are masked."""
        text = "Visit https://example.com or www.example.org for more."
        masked, redactions = mask(text)

        assert "[URL_1]" in masked
        assert "[URL_2]" in masked
        assert "https://example.com" not in masked
        assert "www.example.org" not in masked
        assert len(redactions) == 2

    def test_upi_masking(self):
        """Test UPI IDs are masked (and not confused with emails)."""
        text = "Pay to john@okhdfcbank or jane@upi"
        masked, redactions = mask(text)

        assert "[UPI_1]" in masked
        assert "[UPI_2]" in masked
        assert "john@okhdfcbank" not in masked
        assert "jane@upi" not in masked
        assert len(redactions) == 2
        for r in redactions:
            assert r.kind == "upi"

    def test_upi_not_confused_with_email(self):
        """Test UPI IDs take precedence over email pattern."""
        # UPI pattern should match first since it's earlier in PATTERNS list
        text = "Payment: user@bankname"
        masked, redactions = mask(text)

        # Should be masked as UPI, not email
        assert "[UPI_1]" in masked
        assert len(redactions) == 1
        assert redactions[0].kind == "upi"

    def test_handle_masking(self):
        """Test @handles are masked."""
        text = "Follow @johndoe and @jane_smith on Twitter."
        masked, redactions = mask(text)

        assert "[HANDLE_1]" in masked
        assert "[HANDLE_2]" in masked
        assert "@johndoe" not in masked
        assert "@jane_smith" not in masked
        assert len(redactions) == 2
        for r in redactions:
            assert r.kind == "handle"

    def test_numeric_id_masking(self):
        """Test long numeric IDs are masked."""
        text = "Order ID: 1234567890123456 and ref 9876543210987"
        masked, redactions = mask(text)

        assert "[NUMBER_1]" in masked
        assert "[NUMBER_2]" in masked
        assert "1234567890123456" not in masked
        assert "9876543210987" not in masked
        assert len(redactions) == 2
        for r in redactions:
            assert r.kind == "number"

    def test_multiple_pii_types(self):
        """Test multiple PII types in one text."""
        text = "Email john@example.com, call +91 9876543210, visit https://site.com, pay user@bank, follow @handle, order 123456789012"
        masked, redactions = mask(text)

        assert "[EMAIL_1]" in masked
        assert "[PHONE_1]" in masked
        assert "[URL_1]" in masked
        assert "[UPI_1]" in masked
        assert "[HANDLE_1]" in masked
        assert "[NUMBER_1]" in masked
        assert len(redactions) == 6

    def test_offsets_refer_to_masked_text(self):
        """Test that redaction offsets refer to masked text, not original."""
        text = "Contact: john@example.com"
        masked, redactions = mask(text)

        # The placeholder should be at the correct position in masked text
        assert masked[redactions[0].start:redactions[0].end] == "[EMAIL_1]"
        # Original email was at position 9-28, but masked text has placeholder at different position
        assert redactions[0].start == 9  # "Contact: " = 9 chars
        assert redactions[0].end == 18   # 9 + len("[EMAIL_1]") = 18 (9 chars)

    def test_empty_text(self):
        """Test empty text returns empty result."""
        masked, redactions = mask("")
        assert masked == ""
        assert redactions == []

    def test_no_pii(self):
        """Test text with no PII returns unchanged."""
        text = "Build a modern website quickly."
        masked, redactions = mask(text)

        assert masked == text
        assert redactions == []

    def test_unmask_function(self):
        """Test unmask restores original values."""
        text = "Email john@example.com and call +91 9876543210"
        masked, redactions = mask(text)

        # Build mapping
        original_values = {}
        for r in redactions:
            # Extract original from original text using masked offsets...
            # Actually we need to track original values during masking
            # For this test, we'll manually provide them
            pass

        # Manually test unmask
        original_values = {
            "[EMAIL_1]": "john@example.com",
            "[PHONE_1]": "+91 9876543210",
        }
        restored = unmask(masked, redactions, original_values)
        assert restored == text

    def test_overlapping_matches_prefer_earlier_pattern(self):
        """Test that earlier patterns in PATTERNS list take precedence."""
        # UPI pattern comes before email, so user@bank should be UPI
        text = "Send to user@bankname"
        masked, redactions = mask(text)

        assert len(redactions) == 1
        assert redactions[0].kind == "upi"
        assert "[UPI_1]" in masked

    def test_special_characters_in_email(self):
        """Test emails with special characters."""
        text = "Email: john.doe+tag@example-domain.co.uk"
        masked, redactions = mask(text)

        assert "[EMAIL_1]" in masked
        assert "john.doe+tag@example-domain.co.uk" not in masked
        assert len(redactions) == 1

    def test_phone_with_spaces_and_dashes(self):
        """Test various phone formats."""
        formats = [
            "+91 98765 43210",
            "+91-98765-43210",
            "98765 43210",
            "9876543210",
            "+1 (555) 123-4567",
        ]
        for fmt in formats:
            text = f"Call {fmt} now"
            masked, redactions = mask(text)
            assert "[PHONE_1]" in masked, f"Failed for format: {fmt}"
            assert fmt not in masked, f"Phone not masked for: {fmt}"

    def test_rediaction_counting_per_type(self):
        """Test that counters increment per PII type."""
        text = "Email a@b.com and c@d.com"
        masked, redactions = mask(text)

        assert "[EMAIL_1]" in masked
        assert "[EMAIL_2]" in masked
        placeholders = [r.placeholder for r in redactions]
        assert "[EMAIL_1]" in placeholders
        assert "[EMAIL_2]" in placeholders


class TestSpanConvention:
    """Test that spans follow the convention: masked_text[start:end] == text."""

    def test_span_convention_for_all_types(self):
        """Verify span convention holds for all redaction types."""
        text = "Email: test@example.com, Phone: +91 9876543210, URL: https://site.com, UPI: user@bank, Handle: @user, Number: 123456789012"
        masked, redactions = mask(text)

        for r in redactions:
            # The placeholder text should match masked_text[start:end]
            assert masked[r.start:r.end] == r.placeholder, f"Span convention failed for {r.kind}"
            # Placeholder should be in masked text
            assert r.placeholder in masked


if __name__ == "__main__":
    pytest.main([__file__, "-v"])