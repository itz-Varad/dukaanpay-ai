"""Custom application exceptions and FastAPI error handlers."""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse


class DukaanPayError(Exception):
    """Base exception for DukaanPay AI domain errors."""

    def __init__(self, message: str, status_code: int = status.HTTP_400_BAD_REQUEST) -> None:
        self.message = message
        self.status_code = status_code
        super().__init__(message)


class NotFoundError(DukaanPayError):
    """Raised when a requested resource does not exist."""

    def __init__(self, message: str = "Resource not found") -> None:
        super().__init__(message=message, status_code=status.HTTP_404_NOT_FOUND)


class DuplicateInvoiceError(DukaanPayError):
    """Raised when a duplicate invoice operation is blocked."""

    def __init__(self, message: str = "Duplicate invoice detected") -> None:
        super().__init__(message=message, status_code=status.HTTP_409_CONFLICT)


class ValidationError(DukaanPayError):
    """Raised when business validation fails."""

    def __init__(self, message: str = "Validation failed") -> None:
        super().__init__(message=message, status_code=status.HTTP_422_UNPROCESSABLE_ENTITY)


class BudgetExceededError(DukaanPayError):
    """Raised when available shop budget is insufficient."""

    def __init__(self, message: str = "Available shop budget is insufficient") -> None:
        super().__init__(message=message, status_code=status.HTTP_400_BAD_REQUEST)


class PaymentExecutionError(DukaanPayError):
    """Raised when a mock payment cannot be executed."""

    def __init__(self, message: str = "Payment execution failed") -> None:
        super().__init__(message=message, status_code=status.HTTP_400_BAD_REQUEST)


def register_exception_handlers(app: FastAPI) -> None:
    """Register domain exception handlers on the FastAPI app."""

    @app.exception_handler(DukaanPayError)
    async def dukaanpay_error_handler(
        request: Request, exc: DukaanPayError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.message, "error_type": type(exc).__name__},
        )
