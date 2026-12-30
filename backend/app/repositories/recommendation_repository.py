"""Repository for PaymentRecommendation database operations."""

from sqlalchemy.orm import Session
from app.models.recommendation import PaymentRecommendation


class RecommendationRepository:
    """Data access methods for PaymentRecommendation."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, recommendation: PaymentRecommendation) -> PaymentRecommendation:
        self.db.add(recommendation)
        self.db.commit()
        self.db.refresh(recommendation)
        return recommendation

    def get_by_id(self, recommendation_id: int) -> PaymentRecommendation | None:
        return (
            self.db.query(PaymentRecommendation)
            .filter(PaymentRecommendation.id == recommendation_id)
            .first()
        )

    def get_latest_for_invoice(self, invoice_id: int) -> PaymentRecommendation | None:
        return (
            self.db.query(PaymentRecommendation)
            .filter(PaymentRecommendation.invoice_id == invoice_id)
            .order_by(PaymentRecommendation.created_at.desc(), PaymentRecommendation.id.desc())
            .first()
        )

    def list_for_invoice(self, invoice_id: int) -> list[PaymentRecommendation]:
        return (
            self.db.query(PaymentRecommendation)
            .filter(PaymentRecommendation.invoice_id == invoice_id)
            .order_by(PaymentRecommendation.id.desc())
            .all()
        )
