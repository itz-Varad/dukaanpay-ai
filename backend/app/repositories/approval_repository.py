"""Repository for PaymentApproval database operations."""

from sqlalchemy.orm import Session
from app.models.approval import PaymentApproval


class ApprovalRepository:
    """Data access methods for PaymentApproval."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, approval: PaymentApproval) -> PaymentApproval:
        self.db.add(approval)
        self.db.commit()
        self.db.refresh(approval)
        return approval

    def get_latest_for_invoice(self, invoice_id: int) -> PaymentApproval | None:
        return (
            self.db.query(PaymentApproval)
            .filter(PaymentApproval.invoice_id == invoice_id)
            .order_by(PaymentApproval.created_at.desc(), PaymentApproval.id.desc())
            .first()
        )

    def list_for_invoice(self, invoice_id: int) -> list[PaymentApproval]:
        return (
            self.db.query(PaymentApproval)
            .filter(PaymentApproval.invoice_id == invoice_id)
            .order_by(PaymentApproval.id.desc())
            .all()
        )
