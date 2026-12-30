"""Repository for Supplier database operations."""

from sqlalchemy.orm import Session
from app.models.supplier import Supplier


class SupplierRepository:
    """Data access methods for Supplier."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, supplier: Supplier) -> Supplier:
        self.db.add(supplier)
        self.db.commit()
        self.db.refresh(supplier)
        return supplier

    def get_by_id(self, supplier_id: int) -> Supplier | None:
        return self.db.query(Supplier).filter(Supplier.id == supplier_id).first()

    def get_by_name(self, name: str) -> Supplier | None:
        return (
            self.db.query(Supplier)
            .filter(Supplier.name.ilike(name.strip()))
            .first()
        )

    def list_all(self, skip: int = 0, limit: int = 100) -> list[Supplier]:
        return (
            self.db.query(Supplier)
            .order_by(Supplier.id.asc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def update(self, supplier: Supplier) -> Supplier:
        self.db.commit()
        self.db.refresh(supplier)
        return supplier
