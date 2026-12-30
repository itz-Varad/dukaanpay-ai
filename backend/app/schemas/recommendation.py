"""Pydantic schemas for PaymentRecommendation."""

import json
from datetime import datetime
from pydantic import BaseModel, ConfigDict, field_validator


class RecommendationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    invoice_id: int
    decision: str
    risk_level: str
    confidence_score: float
    reasons: list[str]
    available_budget_snapshot: float
    created_at: datetime

    @field_validator("reasons", mode="before")
    @classmethod
    def parse_reasons(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            try:
                parsed = json.loads(value)
                return parsed if isinstance(parsed, list) else [str(parsed)]
            except json.JSONDecodeError:
                return [value]
        return value
