"""Modular invoice extraction interface with a local/demo fallback implementation."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import date, timedelta
import json
import re


@dataclass
class ExtractedInvoiceData:
    """Structured output from an invoice extractor."""

    supplier_name: str | None = None
    invoice_number: str | None = None
    amount: float | None = None
    currency: str = "INR"
    invoice_date: date | None = None
    due_date: date | None = None
    extraction_source: str = "mock_ocr"
    raw_fields: dict = field(default_factory=dict)


class InvoiceExtractor(ABC):
    """Abstract interface for invoice text/document extraction."""

    @abstractmethod
    def extract(
        self,
        file_bytes: bytes,
        filename: str,
        manual_overrides: dict | None = None,
    ) -> ExtractedInvoiceData:
        """Extract invoice fields from uploaded file bytes with optional manual overrides."""
        raise NotImplementedError


class LocalDemoInvoiceExtractor(InvoiceExtractor):
    """
    Local/demo extractor that requires no external OCR binaries or paid APIs.

    - Attempts lightweight text/JSON parsing if the uploaded file contains readable text.
    - Applies any manual_overrides provided by the shop owner.
    - Falls back to safe, clearly-labeled demo defaults if fields are still missing.
    """

    def extract(
        self,
        file_bytes: bytes,
        filename: str,
        manual_overrides: dict | None = None,
    ) -> ExtractedInvoiceData:
        overrides = manual_overrides or {}
        parsed = self._try_parse_text_or_json(file_bytes)

        today = date.today()
        stem = filename.rsplit(".", 1)[0] if "." in filename else filename
        default_inv_num = f"EXT-{stem[:12].upper().replace(' ', '-')}"

        supplier_name = overrides.get("supplier_name") or parsed.get("supplier_name")
        invoice_number = (
            overrides.get("invoice_number")
            or parsed.get("invoice_number")
            or default_inv_num
        )
        amount = overrides.get("amount") or parsed.get("amount")
        invoice_date = (
            overrides.get("invoice_date")
            or parsed.get("invoice_date")
            or today
        )
        due_date = (
            overrides.get("due_date")
            or parsed.get("due_date")
            or (invoice_date + timedelta(days=15))
        )
        currency = overrides.get("currency") or parsed.get("currency") or "INR"

        source = "manual_fallback" if overrides.get("amount") else "mock_ocr"

        raw_fields = {
            "filename": filename,
            "parsed_from_file": parsed,
            "manual_overrides_applied": {
                k: str(v) for k, v in overrides.items() if v is not None
            },
            "extraction_source": source,
        }

        return ExtractedInvoiceData(
            supplier_name=supplier_name,
            invoice_number=invoice_number,
            amount=float(amount) if amount is not None else None,
            currency=currency,
            invoice_date=invoice_date,
            due_date=due_date,
            extraction_source=source,
            raw_fields=raw_fields,
        )

    def _try_parse_text_or_json(self, file_bytes: bytes) -> dict:
        if not file_bytes:
            return {}
        try:
            text = file_bytes.decode("utf-8", errors="ignore")
        except Exception:
            return {}

        # Try JSON payload first
        stripped = text.strip()
        if stripped.startswith("{") and stripped.endswith("}"):
            try:
                data = json.loads(stripped)
                if isinstance(data, dict):
                    return self._normalize_dict(data)
            except json.JSONDecodeError:
                pass

        # Lightweight regex extraction for plain-text / text-based PDFs
        result: dict = {}
        patterns = {
            "invoice_number": r"(?:invoice\s*(?:no|number|#)|inv\s*#?)\s*[:\-]\s*([A-Za-z0-9\-/]+)",
            "supplier_name": r"(?:supplier|vendor|from)\s*[:\-]\s*([^\r\n]+)",
            "amount": r"(?:total\s*amount|amount|total)\s*[:\-]\s*(?:INR|Rs\.?|₹)?\s*([0-9]+(?:\.[0-9]{1,2})?)",
            "invoice_date": r"(?:invoice\s*date|date)\s*[:\-]\s*(\d{4}-\d{2}-\d{2})",
            "due_date": r"(?:due\s*date)\s*[:\-]\s*(\d{4}-\d{2}-\d{2})",
        }
        for key, pattern in patterns.items():
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                val = match.group(1).strip()
                if key == "amount":
                    try:
                        result[key] = float(val)
                    except ValueError:
                        pass
                elif key in ("invoice_date", "due_date"):
                    try:
                        result[key] = date.fromisoformat(val)
                    except ValueError:
                        pass
                else:
                    result[key] = val
        return result

    def _normalize_dict(self, data: dict) -> dict:
        normalized: dict = {}
        if "supplier_name" in data:
            normalized["supplier_name"] = str(data["supplier_name"])
        if "invoice_number" in data:
            normalized["invoice_number"] = str(data["invoice_number"])
        if "amount" in data:
            try:
                normalized["amount"] = float(data["amount"])
            except (TypeError, ValueError):
                pass
        if "currency" in data:
            normalized["currency"] = str(data["currency"])
        for date_key in ("invoice_date", "due_date"):
            if date_key in data and isinstance(data[date_key], str):
                try:
                    normalized[date_key] = date.fromisoformat(data[date_key])
                except ValueError:
                    pass
        return normalized


def get_invoice_extractor() -> InvoiceExtractor:
    """Factory returning the active invoice extractor implementation."""
    return LocalDemoInvoiceExtractor()
