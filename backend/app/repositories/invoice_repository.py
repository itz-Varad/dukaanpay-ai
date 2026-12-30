"""Repository for Invoice database operations."""

from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.invoice import Invoice


class InvoiceRepository:
    """Data access methods for Invoice."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, invoice: Invoice) -> Invoice:
        self.db.add(invoice)
        self.db.commit()
        self.db.refresh(invoice)
        return invoice

    def get_by_id(self, invoice_id: int) -> Invoice | None:
        return self.db.query(Invoice).filter(Invoice.id == invoice_id).first()

    def list_all(
        self,
        status: str | None = None,
        supplier_id: int | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> list[Invoice]:
        query = self.db.query(Invoice)
        if status is not None:
            query = query.filter(Invoice.status == status)
        if supplier_id is not None:
            query = query.filter(Invoice.supplier_id == supplier_id)
        return query.order_by(Invoice.id.desc()).offset(skip).limit(limit).all()

    def find_existing_by_supplier_and_number(
        self,
        supplier_id: int,
        invoice_number: str,
        exclude_invoice_id: int | None = None,
    ) -> Invoice | None:
        normalized_num = invoice_number.strip().lower()
        query = self.db.query(Invoice).filter(
            Invoice.supplier_id == supplier_id,
            func.lower(func.trim(Invoice.invoice_number)) == normalized_num,
        )
        if exclude_invoice_id is not None:
            query = query.filter(Invoice.id != exclude_invoice_id)
        return query.order_by(Invoice.id.asc()).first()

    def update(self, invoice: Invoice) -> Invoice:
        self.db.commit()
        self.db.refresh(invoice)
        return invoice
