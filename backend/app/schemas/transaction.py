"""Pydantic schemas for Mock Payment execution and Transactions."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class PaymentExecuteRequest(BaseModel):
    payment_method: str = Field(default="MOCK_UPI", max_length=50)
    simulate_failure: bool = False


class TransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    invoice_id: int
    supplier_id: int
    approval_id: int | None
    reference_id: str
    amount: float
    currency: str
    payment_method: str
    status: str
    is_simulated: bool
    failure_reason: str | None
    created_at: datetime
