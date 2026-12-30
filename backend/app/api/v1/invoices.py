"""Invoice, validation, recommendation, approval, and mock payment endpoints."""

from datetime import date
from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.approval import ApprovalCreate, ApprovalResponse
from app.schemas.invoice import (
    InvoiceCreate,
    InvoiceResponse,
    InvoiceUploadResponse,
    InvoiceValidationResponse,
)
from app.schemas.recommendation import RecommendationResponse
from app.schemas.transaction import PaymentExecuteRequest, TransactionResponse
from app.services.invoice_service import InvoiceService
from app.services.payment_service import PaymentService
from app.services.recommendation_service import RecommendationService

router = APIRouter(prefix="/invoices", tags=["Invoices & Payments"])


@router.post(
    "",
    response_model=InvoiceResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an invoice manually",
)
def create_invoice(
    payload: InvoiceCreate, db: Session = Depends(get_db)
) -> InvoiceResponse:
    service = InvoiceService(db)
    return service.create_invoice(payload)


@router.post(
    "/upload",
    response_model=InvoiceUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload an invoice file (PDF/image/text) and extract fields",
)
async def upload_invoice(
    file: UploadFile = File(...),
    supplier_id: int | None = Form(default=None),
    supplier_name: str | None = Form(default=None),
    invoice_number: str | None = Form(default=None),
    amount: float | None = Form(default=None),
    invoice_date: date | None = Form(default=None),
    due_date: date | None = Form(default=None),
    notes: str | None = Form(default=None),
    db: Session = Depends(get_db),
) -> InvoiceUploadResponse:
    file_bytes = await file.read()
    service = InvoiceService(db)
    invoice, raw_fields, validation = service.upload_invoice(
        file_bytes=file_bytes,
        filename=file.filename or "uploaded_invoice.txt",
        supplier_id=supplier_id,
        supplier_name=supplier_name,
        invoice_number=invoice_number,
        amount=amount,
        invoice_date=invoice_date,
        due_date=due_date,
        notes=notes,
    )
    return InvoiceUploadResponse(
        invoice=InvoiceResponse.model_validate(invoice),
        extracted_fields=raw_fields,
        validation=validation,
    )


@router.get(
    "",
    response_model=list[InvoiceResponse],
    summary="List invoices",
)
def list_invoices(
    status_filter: str | None = Query(default=None, alias="status"),
    supplier_id: int | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[InvoiceResponse]:
    service = InvoiceService(db)
    return service.list_invoices(
        status=status_filter, supplier_id=supplier_id, skip=skip, limit=limit
    )


@router.get(
    "/{invoice_id}",
    response_model=InvoiceResponse,
    summary="Inspect an invoice by ID",
)
def get_invoice(invoice_id: int, db: Session = Depends(get_db)) -> InvoiceResponse:
    service = InvoiceService(db)
    return service.get_invoice(invoice_id)


@router.post(
    "/{invoice_id}/validate",
    response_model=InvoiceValidationResponse,
    summary="Validate invoice fields and check for duplicates",
)
def validate_invoice(
    invoice_id: int, db: Session = Depends(get_db)
) -> InvoiceValidationResponse:
    service = InvoiceService(db)
    return service.validate_invoice(invoice_id)


@router.post(
    "/{invoice_id}/recommend",
    response_model=RecommendationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate an explainable payment recommendation",
)
def generate_recommendation(
    invoice_id: int, db: Session = Depends(get_db)
) -> RecommendationResponse:
    service = RecommendationService(db)
    return service.generate_recommendation(invoice_id)


@router.get(
    "/{invoice_id}/recommendations",
    response_model=list[RecommendationResponse],
    summary="List recommendations generated for an invoice",
)
def list_recommendations(
    invoice_id: int, db: Session = Depends(get_db)
) -> list[RecommendationResponse]:
    service = RecommendationService(db)
    return service.list_recommendations(invoice_id)


@router.post(
    "/{invoice_id}/decision",
    response_model=ApprovalResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Approve or reject an invoice payment",
)
def decide_invoice(
    invoice_id: int, payload: ApprovalCreate, db: Session = Depends(get_db)
) -> ApprovalResponse:
    service = PaymentService(db)
    return service.approve_or_reject_invoice(invoice_id, payload)


@router.post(
    "/{invoice_id}/pay",
    response_model=TransactionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Execute a simulated mock payment for an approved invoice",
)
def execute_mock_payment(
    invoice_id: int,
    payload: PaymentExecuteRequest = PaymentExecuteRequest(),
    db: Session = Depends(get_db),
) -> TransactionResponse:
    service = PaymentService(db)
    return service.execute_mock_payment(invoice_id, payload)
