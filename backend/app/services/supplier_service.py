"""Business logic for supplier management."""

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.models.supplier import Supplier
from app.repositories.supplier_repository import SupplierRepository
from app.schemas.supplier import SupplierCreate, SupplierUpdate


class SupplierService:
    """Service for managing suppliers."""

    def __init__(self, db: Session) -> None:
        self.repo = SupplierRepository(db)

    def create_supplier(self, data: SupplierCreate) -> Supplier:
        supplier = Supplier(**data.model_dump())
        return self.repo.create(supplier)

    def list_suppliers(self, skip: int = 0, limit: int = 100) -> list[Supplier]:
        return self.repo.list_all(skip=skip, limit=limit)

    def get_supplier(self, supplier_id: int) -> Supplier:
        supplier = self.repo.get_by_id(supplier_id)
        if supplier is None:
            raise NotFoundError(f"Supplier with id {supplier_id} not found.")
        return supplier

    def update_supplier(self, supplier_id: int, data: SupplierUpdate) -> Supplier:
        supplier = self.get_supplier(supplier_id)
        updates = data.model_dump(exclude_unset=True)
        for key, value in updates.items():
            setattr(supplier, key, value)
        return self.repo.update(supplier)
