"""Repository for Transaction database operations."""

from sqlalchemy.orm import Session
from app.models.transaction import Transaction


class TransactionRepository:
    """Data access methods for Transaction."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, transaction: Transaction) -> Transaction:
        self.db.add(transaction)
        self.db.commit()
        self.db.refresh(transaction)
        return transaction

    def get_by_id(self, transaction_id: int) -> Transaction | None:
        return (
            self.db.query(Transaction)
            .filter(Transaction.id == transaction_id)
            .first()
        )

    def get_successful_for_invoice(self, invoice_id: int) -> Transaction | None:
        return (
            self.db.query(Transaction)
            .filter(Transaction.invoice_id == invoice_id, Transaction.status == "paid")
            .first()
        )

    def list_all(
        self,
        invoice_id: int | None = None,
        supplier_id: int | None = None,
        status: str | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> list[Transaction]:
        query = self.db.query(Transaction)
        if invoice_id is not None:
            query = query.filter(Transaction.invoice_id == invoice_id)
        if supplier_id is not None:
            query = query.filter(Transaction.supplier_id == supplier_id)
        if status is not None:
            query = query.filter(Transaction.status == status)
        return query.order_by(Transaction.id.desc()).offset(skip).limit(limit).all()
