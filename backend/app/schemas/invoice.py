"""Pydantic schemas for Invoice operations."""

from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, Field


class InvoiceCreate(BaseModel):
    supplier_id: int = Field(..., gt=0)
    invoice_number: str = Field(..., min_length=1, max_length=100)
    amount: float = Field(..., gt=0)
    currency: str = Field(default="INR", max_length=10)
    invoice_date: date
    due_date: date
    notes: str | None = None


class InvoiceValidationResponse(BaseModel):
    invoice_id: int
    is_valid: bool
    is_duplicate: bool
    duplicate_of_invoice_id: int | None
    status: str
    errors: list[str]
    warnings: list[str]


class InvoiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    supplier_id: int
    invoice_number: str
    amount: float
    currency: str
    invoice_date: date
    due_date: date
    status: str
    is_duplicate: bool
    duplicate_of_invoice_id: int | None
    validation_errors: str | None
    extraction_source: str
    file_name: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime


class InvoiceUploadResponse(BaseModel):
    invoice: InvoiceResponse
    extracted_fields: dict
    validation: InvoiceValidationResponse
