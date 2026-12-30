"""Business logic for invoice management, extraction, and validation."""

from datetime import date
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError, ValidationError
from app.integrations.invoice_extractor import get_invoice_extractor
from app.models.invoice import Invoice
from app.repositories.invoice_repository import InvoiceRepository
from app.repositories.supplier_repository import SupplierRepository
from app.schemas.invoice import InvoiceCreate, InvoiceValidationResponse


class InvoiceService:
    """Service for creating, uploading, listing, and validating invoices."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = InvoiceRepository(db)
        self.supplier_repo = SupplierRepository(db)

    def create_invoice(
        self,
        data: InvoiceCreate,
        extraction_source: str = "manual",
        file_name: str | None = None,
    ) -> Invoice:
        supplier = self.supplier_repo.get_by_id(data.supplier_id)
        if supplier is None:
            raise NotFoundError(f"Supplier with id {data.supplier_id} not found.")

        existing = self.repo.find_existing_by_supplier_and_number(
            supplier_id=data.supplier_id,
            invoice_number=data.invoice_number,
        )
        errors = self._collect_validation_errors(
            amount=data.amount,
            invoice_date=data.invoice_date,
            due_date=data.due_date,
        )

        is_duplicate = existing is not None
        if is_duplicate:
            status = "duplicate"
        elif errors:
            status = "pending"
        else:
            status = "validated"

        invoice = Invoice(
            supplier_id=data.supplier_id,
            invoice_number=data.invoice_number.strip(),
            amount=round(data.amount, 2),
            currency=data.currency,
            invoice_date=data.invoice_date,
            due_date=data.due_date,
            status=status,
            is_duplicate=is_duplicate,
            duplicate_of_invoice_id=existing.id if existing else None,
            validation_errors="; ".join(errors) if errors else None,
            extraction_source=extraction_source,
            file_name=file_name,
            notes=data.notes,
        )
        return self.repo.create(invoice)

    def upload_invoice(
        self,
        file_bytes: bytes,
        filename: str,
        supplier_id: int | None = None,
        supplier_name: str | None = None,
        invoice_number: str | None = None,
        amount: float | None = None,
        invoice_date: date | None = None,
        due_date: date | None = None,
        notes: str | None = None,
    ) -> tuple[Invoice, dict, InvoiceValidationResponse]:
        extractor = get_invoice_extractor()
        overrides = {
            "supplier_name": supplier_name,
            "invoice_number": invoice_number,
            "amount": amount,
            "invoice_date": invoice_date,
            "due_date": due_date,
        }
        extracted = extractor.extract(
            file_bytes=file_bytes,
            filename=filename,
            manual_overrides=overrides,
        )

        resolved_supplier_id = supplier_id
        if resolved_supplier_id is None and extracted.supplier_name:
            matched_supplier = self.supplier_repo.get_by_name(extracted.supplier_name)
            if matched_supplier is not None:
                resolved_supplier_id = matched_supplier.id

        if resolved_supplier_id is None:
            raise ValidationError(
                "Could not identify supplier from file. Please provide a valid supplier_id."
            )

        if extracted.amount is None or extracted.amount <= 0:
            raise ValidationError(
                "Could not extract a positive invoice amount. Please enter amount manually."
            )

        if extracted.invoice_number is None or not extracted.invoice_number.strip():
            raise ValidationError(
                "Could not extract invoice number. Please enter invoice_number manually."
            )

        assert extracted.invoice_date is not None
        assert extracted.due_date is not None

        invoice_data = InvoiceCreate(
            supplier_id=resolved_supplier_id,
            invoice_number=extracted.invoice_number,
            amount=extracted.amount,
            currency=extracted.currency,
            invoice_date=extracted.invoice_date,
            due_date=extracted.due_date,
            notes=notes,
        )
        invoice = self.create_invoice(
            data=invoice_data,
            extraction_source=extracted.extraction_source,
            file_name=filename,
        )
        validation = self.validate_invoice(invoice.id)
        return invoice, extracted.raw_fields, validation

    def list_invoices(
        self,
        status: str | None = None,
        supplier_id: int | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> list[Invoice]:
        return self.repo.list_all(
            status=status, supplier_id=supplier_id, skip=skip, limit=limit
        )

    def get_invoice(self, invoice_id: int) -> Invoice:
        invoice = self.repo.get_by_id(invoice_id)
        if invoice is None:
            raise NotFoundError(f"Invoice with id {invoice_id} not found.")
        return invoice

    def validate_invoice(self, invoice_id: int) -> InvoiceValidationResponse:
        invoice = self.get_invoice(invoice_id)
        errors = self._collect_validation_errors(
            amount=invoice.amount,
            invoice_date=invoice.invoice_date,
            due_date=invoice.due_date,
        )
        warnings: list[str] = []

        existing = self.repo.find_existing_by_supplier_and_number(
            supplier_id=invoice.supplier_id,
            invoice_number=invoice.invoice_number,
            exclude_invoice_id=invoice.id,
        )
        is_duplicate = existing is not None
        if is_duplicate:
            errors.append(
                f"Duplicate invoice: supplier {invoice.supplier_id} already has "
                f"invoice '{invoice.invoice_number}' (id={existing.id})."
            )

        if invoice.due_date < date.today():
            warnings.append("Invoice due date is in the past (overdue).")

        invoice.is_duplicate = is_duplicate
        invoice.duplicate_of_invoice_id = existing.id if existing else None
        invoice.validation_errors = "; ".join(errors) if errors else None

        if invoice.status in ("pending", "validated", "duplicate"):
            if is_duplicate:
                invoice.status = "duplicate"
            elif errors:
                invoice.status = "pending"
            else:
                invoice.status = "validated"

        self.repo.update(invoice)

        return InvoiceValidationResponse(
            invoice_id=invoice.id,
            is_valid=len(errors) == 0,
            is_duplicate=is_duplicate,
            duplicate_of_invoice_id=invoice.duplicate_of_invoice_id,
            status=invoice.status,
            errors=errors,
            warnings=warnings,
        )

    @staticmethod
    def _collect_validation_errors(
        amount: float, invoice_date: date, due_date: date
    ) -> list[str]:
        errors: list[str] = []
        if amount <= 0:
            errors.append("Invoice amount must be greater than zero.")
        if due_date < invoice_date:
            errors.append("Due date cannot be earlier than invoice date.")
        return errors
