"""Pydantic schemas for Supplier operations."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class SupplierCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    phone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=150)
    gst_number: str | None = Field(default=None, max_length=30)
    upi_id: str | None = Field(default=None, max_length=100)
    bank_account_last4: str | None = Field(default=None, min_length=4, max_length=4)
    is_verified: bool = True
    notes: str | None = None


class SupplierUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=150)
    phone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=150)
    gst_number: str | None = Field(default=None, max_length=30)
    upi_id: str | None = Field(default=None, max_length=100)
    bank_account_last4: str | None = Field(default=None, min_length=4, max_length=4)
    is_verified: bool | None = None
    notes: str | None = None


class SupplierResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    phone: str | None
    email: str | None
    gst_number: str | None
    upi_id: str | None
    bank_account_last4: str | None
    is_verified: bool
    notes: str | None
    created_at: datetime
    updated_at: datetime
