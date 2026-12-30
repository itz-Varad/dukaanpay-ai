"""Business logic for generating explainable payment recommendations."""

import json
from sqlalchemy.orm import Session

from app.intelligence.decision_engine import DecisionInput, PaymentDecisionEngine
from app.models.recommendation import PaymentRecommendation
from app.repositories.budget_repository import BudgetRepository
from app.repositories.recommendation_repository import RecommendationRepository
from app.services.invoice_service import InvoiceService
from app.services.supplier_service import SupplierService


class RecommendationService:
    """Service that orchestrates validation, budget lookup, and decision engine."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = RecommendationRepository(db)
        self.invoice_service = InvoiceService(db)
        self.supplier_service = SupplierService(db)
        self.budget_repo = BudgetRepository(db)
        self.engine = PaymentDecisionEngine()

    def generate_recommendation(self, invoice_id: int) -> PaymentRecommendation:
        invoice = self.invoice_service.get_invoice(invoice_id)
        validation = self.invoice_service.validate_invoice(invoice_id)
        supplier = self.supplier_service.get_supplier(invoice.supplier_id)
        budget = self.budget_repo.get_settings()

        decision_input = DecisionInput(
            amount=invoice.amount,
            invoice_date=invoice.invoice_date,
            due_date=invoice.due_date,
            is_duplicate=validation.is_duplicate,
            validation_errors=validation.errors,
            available_budget=budget.available_budget,
            high_value_threshold=budget.high_value_threshold,
            supplier_verified=supplier.is_verified,
            supplier_name=supplier.name,
        )
        output = self.engine.evaluate(decision_input)

        recommendation = PaymentRecommendation(
            invoice_id=invoice.id,
            decision=output.decision,
            risk_level=output.risk_level,
            confidence_score=output.confidence_score,
            reasons=json.dumps(output.reasons),
            available_budget_snapshot=budget.available_budget,
        )
        return self.repo.create(recommendation)

    def list_recommendations(self, invoice_id: int) -> list[PaymentRecommendation]:
        # Ensure invoice exists
        self.invoice_service.get_invoice(invoice_id)
        return self.repo.list_for_invoice(invoice_id)
