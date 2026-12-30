"""Supplier REST endpoints."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.supplier import SupplierCreate, SupplierResponse, SupplierUpdate
from app.services.supplier_service import SupplierService

router = APIRouter(prefix="/suppliers", tags=["Suppliers"])


@router.post(
    "",
    response_model=SupplierResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new supplier",
)
def create_supplier(
    payload: SupplierCreate, db: Session = Depends(get_db)
) -> SupplierResponse:
    service = SupplierService(db)
    return service.create_supplier(payload)


@router.get(
    "",
    response_model=list[SupplierResponse],
    summary="List all suppliers",
)
def list_suppliers(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[SupplierResponse]:
    service = SupplierService(db)
    return service.list_suppliers(skip=skip, limit=limit)


@router.get(
    "/{supplier_id}",
    response_model=SupplierResponse,
    summary="Get supplier by ID",
)
def get_supplier(supplier_id: int, db: Session = Depends(get_db)) -> SupplierResponse:
    service = SupplierService(db)
    return service.get_supplier(supplier_id)


@router.patch(
    "/{supplier_id}",
    response_model=SupplierResponse,
    summary="Update supplier details",
)
def update_supplier(
    supplier_id: int, payload: SupplierUpdate, db: Session = Depends(get_db)
) -> SupplierResponse:
    service = SupplierService(db)
    return service.update_supplier(supplier_id, payload)
