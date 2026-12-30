"""Pydantic schemas for PaymentApproval."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class ApprovalCreate(BaseModel):
    action: Literal["approved", "rejected"]
    decided_by: str = Field(default="shop_owner", min_length=1, max_length=100)
    comment: str | None = None
    recommendation_id: int | None = None


class ApprovalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    invoice_id: int
    recommendation_id: int | None
    action: str
    decided_by: str
    comment: str | None
    created_at: datetime
