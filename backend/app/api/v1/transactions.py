"""Transaction history REST endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.transaction import TransactionResponse
from app.services.payment_service import PaymentService

router = APIRouter(prefix="/transactions", tags=["Transactions"])


@router.get(
    "",
    response_model=list[TransactionResponse],
    summary="View simulated transaction history",
)
def list_transactions(
    invoice_id: int | None = Query(default=None),
    supplier_id: int | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[TransactionResponse]:
    service = PaymentService(db)
    return service.list_transactions(
        invoice_id=invoice_id,
        supplier_id=supplier_id,
        status=status_filter,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/{transaction_id}",
    response_model=TransactionResponse,
    summary="Get transaction by ID",
)
def get_transaction(
    transaction_id: int, db: Session = Depends(get_db)
) -> TransactionResponse:
    service = PaymentService(db)
    return service.get_transaction(transaction_id)
