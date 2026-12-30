"""Business logic for shop-owner approvals, mock payment execution, and transactions."""

from sqlalchemy.orm import Session

from app.core.exceptions import (
    BudgetExceededError,
    DuplicateInvoiceError,
    NotFoundError,
    PaymentExecutionError,
)
from app.integrations.mock_payment_gateway import MockPaymentGateway
from app.models.approval import PaymentApproval
from app.models.transaction import Transaction
from app.repositories.approval_repository import ApprovalRepository
from app.repositories.invoice_repository import InvoiceRepository
from app.repositories.recommendation_repository import RecommendationRepository
from app.repositories.transaction_repository import TransactionRepository
from app.schemas.approval import ApprovalCreate
from app.schemas.transaction import PaymentExecuteRequest
from app.services.budget_service import BudgetService


class PaymentService:
    """Service handling approval workflow, mock payment execution, and transaction history."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.invoice_repo = InvoiceRepository(db)
        self.recommendation_repo = RecommendationRepository(db)
        self.approval_repo = ApprovalRepository(db)
        self.transaction_repo = TransactionRepository(db)
        self.budget_service = BudgetService(db)
        self.gateway = MockPaymentGateway()

    def approve_or_reject_invoice(
        self, invoice_id: int, data: ApprovalCreate
    ) -> PaymentApproval:
        invoice = self.invoice_repo.get_by_id(invoice_id)
        if invoice is None:
            raise NotFoundError(f"Invoice with id {invoice_id} not found.")

        if invoice.status == "paid":
            raise PaymentExecutionError(
                "Invoice has already been paid and cannot be modified."
            )

        if data.action == "approved" and invoice.is_duplicate:
            raise DuplicateInvoiceError(
                "Cannot approve a duplicate invoice."
            )

        recommendation_id = data.recommendation_id
        if recommendation_id is None:
            latest_rec = self.recommendation_repo.get_latest_for_invoice(invoice_id)
            if latest_rec is not None:
                recommendation_id = latest_rec.id

        approval = PaymentApproval(
            invoice_id=invoice_id,
            recommendation_id=recommendation_id,
            action=data.action,
            decided_by=data.decided_by,
            comment=data.comment,
        )
        created = self.approval_repo.create(approval)

        invoice.status = data.action  # "approved" or "rejected"
        self.invoice_repo.update(invoice)
        return created

    def execute_mock_payment(
        self, invoice_id: int, request: PaymentExecuteRequest
    ) -> Transaction:
        invoice = self.invoice_repo.get_by_id(invoice_id)
        if invoice is None:
            raise NotFoundError(f"Invoice with id {invoice_id} not found.")

        # Rule: An invoice must not be paid twice.
        existing_paid = self.transaction_repo.get_successful_for_invoice(invoice_id)
        if invoice.status == "paid" or existing_paid is not None:
            raise PaymentExecutionError(
                "Invoice has already been paid. Double payment is prohibited."
            )

        # Rule: Duplicate invoices cannot be paid.
        if invoice.is_duplicate or invoice.status == "duplicate":
            raise DuplicateInvoiceError(
                "Duplicate invoice cannot be paid."
            )

        # Rule: Rejected recommendations/invoices cannot be executed.
        if invoice.status == "rejected":
            raise PaymentExecutionError(
                "Rejected invoice cannot be executed."
            )

        # Rule: Payment must not execute without shop-owner approval.
        latest_approval = self.approval_repo.get_latest_for_invoice(invoice_id)
        if invoice.status != "approved" or latest_approval is None or latest_approval.action != "approved":
            raise PaymentExecutionError(
                "Shop-owner approval is required before executing payment."
            )

        # Rule: Payment execution must check the available budget.
        if not self.budget_service.check_budget(invoice.amount):
            budget = self.budget_service.get_budget()
            failed_txn = self.gateway.execute_payment(
                amount=invoice.amount,
                currency=invoice.currency,
                payment_method=request.payment_method,
                simulate_failure=True,
            )
            txn = Transaction(
                invoice_id=invoice.id,
                supplier_id=invoice.supplier_id,
                approval_id=latest_approval.id,
                reference_id=failed_txn.reference_id,
                amount=invoice.amount,
                currency=invoice.currency,
                payment_method=request.payment_method,
                status="failed",
                is_simulated=True,
                failure_reason=(
                    f"Insufficient shop budget: required {invoice.amount:.2f}, "
                    f"available {budget.available_budget:.2f}."
                ),
            )
            self.transaction_repo.create(txn)
            invoice.status = "failed"
            self.invoice_repo.update(invoice)
            raise BudgetExceededError(
                f"Available shop budget (INR {budget.available_budget:,.2f}) is "
                f"insufficient for invoice amount (INR {invoice.amount:,.2f})."
            )

        result = self.gateway.execute_payment(
            amount=invoice.amount,
            currency=invoice.currency,
            payment_method=request.payment_method,
            simulate_failure=request.simulate_failure,
        )

        txn = Transaction(
            invoice_id=invoice.id,
            supplier_id=invoice.supplier_id,
            approval_id=latest_approval.id,
            reference_id=result.reference_id,
            amount=invoice.amount,
            currency=invoice.currency,
            payment_method=request.payment_method,
            status=result.status,
            is_simulated=result.is_simulated,
            failure_reason=result.failure_reason,
        )
        created_txn = self.transaction_repo.create(txn)

        if result.status == "paid":
            self.budget_service.deduct_budget(invoice.amount)
            invoice.status = "paid"
        else:
            invoice.status = "failed"
        self.invoice_repo.update(invoice)

        return created_txn

    def list_transactions(
        self,
        invoice_id: int | None = None,
        supplier_id: int | None = None,
        status: str | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> list[Transaction]:
        return self.transaction_repo.list_all(
            invoice_id=invoice_id,
            supplier_id=supplier_id,
            status=status,
            skip=skip,
            limit=limit,
        )

    def get_transaction(self, transaction_id: int) -> Transaction:
        txn = self.transaction_repo.get_by_id(transaction_id)
        if txn is None:
            raise NotFoundError(f"Transaction with id {transaction_id} not found.")
        return txn
