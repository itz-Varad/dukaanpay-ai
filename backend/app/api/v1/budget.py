"""Shop budget and settings REST endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.budget import BudgetResponse, BudgetUpdate
from app.services.budget_service import BudgetService

router = APIRouter(prefix="/budget", tags=["Shop Budget"])


@router.get(
    "",
    response_model=BudgetResponse,
    summary="View current shop budget and thresholds",
)
def get_budget(db: Session = Depends(get_db)) -> BudgetResponse:
    service = BudgetService(db)
    return service.get_budget()


@router.put(
    "",
    response_model=BudgetResponse,
    summary="Update shop budget and risk thresholds",
)
def update_budget(
    payload: BudgetUpdate, db: Session = Depends(get_db)
) -> BudgetResponse:
    service = BudgetService(db)
    return service.update_budget(payload)
