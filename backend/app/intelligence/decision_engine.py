"""
Explainable, rule-based payment decision engine for DukaanPay AI.

Note: This is a transparent rule-based decision engine (not a trained ML model).
Every recommendation includes explicit human-readable reasons.
"""

from dataclasses import dataclass
from datetime import date


@dataclass
class DecisionInput:
    """Inputs evaluated by the payment decision engine."""

    amount: float
    invoice_date: date
    due_date: date
    is_duplicate: bool
    validation_errors: list[str]
    available_budget: float
    high_value_threshold: float
    supplier_verified: bool
    supplier_name: str
    today: date | None = None


@dataclass
class DecisionOutput:
    """Explainable decision output."""

    decision: str  # APPROVE, REVIEW, REJECT
    risk_level: str  # LOW, MEDIUM, HIGH
    confidence_score: float
    reasons: list[str]


class PaymentDecisionEngine:
    """Rule-based decision engine for supplier invoice payments."""

    def evaluate(self, data: DecisionInput) -> DecisionOutput:
        today = data.today or date.today()
        reasons: list[str] = []

        # 1. Hard-stop rules -> REJECT
        if data.is_duplicate:
            reasons.append(
                "Duplicate invoice detected for the same supplier and invoice number."
            )
            return DecisionOutput(
                decision="REJECT",
                risk_level="HIGH",
                confidence_score=0.98,
                reasons=reasons,
            )

        if data.validation_errors:
            reasons.extend(data.validation_errors)
            return DecisionOutput(
                decision="REJECT",
                risk_level="HIGH",
                confidence_score=0.95,
                reasons=reasons,
            )

        if data.amount > data.available_budget:
            reasons.append(
                f"Invoice amount (INR {data.amount:,.2f}) exceeds available shop budget "
                f"(INR {data.available_budget:,.2f})."
            )
            return DecisionOutput(
                decision="REJECT",
                risk_level="HIGH",
                confidence_score=0.95,
                reasons=reasons,
            )

        # 2. Review triggers -> REVIEW
        review_flags: list[str] = []

        if not data.supplier_verified:
            review_flags.append(
                f"Supplier '{data.supplier_name}' is not marked as verified."
            )

        if data.amount > data.high_value_threshold:
            review_flags.append(
                f"Invoice amount (INR {data.amount:,.2f}) exceeds high-value threshold "
                f"(INR {data.high_value_threshold:,.2f})."
            )

        budget_ratio = (
            data.amount / data.available_budget if data.available_budget > 0 else 1.0
        )
        if budget_ratio > 0.60:
            review_flags.append(
                f"Payment would consume {budget_ratio * 100:.1f}% of remaining shop budget."
            )

        days_until_due = (data.due_date - today).days
        if days_until_due < -30:
            review_flags.append(
                f"Invoice is overdue by {abs(days_until_due)} days; verify with supplier before paying."
            )
        elif days_until_due < 0:
            reasons.append(
                f"Invoice is overdue by {abs(days_until_due)} day(s) — prioritize payment."
            )
        elif days_until_due <= 3:
            reasons.append(
                f"Invoice is due soon (in {days_until_due} day(s))."
            )
        else:
            reasons.append(
                f"Invoice is due in {days_until_due} day(s) on {data.due_date.isoformat()}."
            )

        if review_flags:
            return DecisionOutput(
                decision="REVIEW",
                risk_level="MEDIUM",
                confidence_score=0.78,
                reasons=review_flags + reasons,
            )

        # 3. Safe to approve -> APPROVE
        reasons.insert(
            0,
            f"All checks passed: verified supplier '{data.supplier_name}', no duplicate, "
            f"and within available budget (INR {data.available_budget:,.2f}).",
        )
        return DecisionOutput(
            decision="APPROVE",
            risk_level="LOW",
            confidence_score=0.92,
            reasons=reasons,
        )
