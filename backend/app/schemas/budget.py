"""Pydantic schemas for ShopSettings / Budget."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class BudgetUpdate(BaseModel):
    shop_name: str | None = Field(default=None, min_length=1, max_length=150)
    total_budget: float | None = Field(default=None, gt=0)
    available_budget: float | None = Field(default=None, ge=0)
    high_value_threshold: float | None = Field(default=None, gt=0)


class BudgetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    shop_name: str
    total_budget: float
    available_budget: float
    currency: str
    high_value_threshold: float
    updated_at: datetime
