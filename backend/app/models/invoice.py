"""Invoice ORM model."""

from datetime import date, datetime, timezone
from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


def utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


class Invoice(Base):
    """Represents a supplier invoice uploaded or entered into the system."""

    __tablename__ = "invoices"
    __table_args__ = (
        Index("ix_invoices_supplier_invoice_num", "supplier_id", "invoice_number"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    supplier_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("suppliers.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    invoice_number: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    invoice_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    status: Mapped[str] = mapped_column(
        String(30), default="pending", nullable=False, index=True
    )
    is_duplicate: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    duplicate_of_invoice_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("invoices.id", ondelete="SET NULL"), nullable=True
    )
    validation_errors: Mapped[str | None] = mapped_column(Text, nullable=True)
    extraction_source: Mapped[str] = mapped_column(
        String(30), default="manual", nullable=False
    )
    file_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    supplier = relationship("Supplier", back_populates="invoices")
    recommendations = relationship(
        "PaymentRecommendation",
        back_populates="invoice",
        cascade="all, delete-orphan",
        order_by="PaymentRecommendation.created_at.desc()",
    )
    approvals = relationship(
        "PaymentApproval",
        back_populates="invoice",
        cascade="all, delete-orphan",
        order_by="PaymentApproval.created_at.desc()",
    )
    transactions = relationship(
        "Transaction",
        back_populates="invoice",
        cascade="all, delete-orphan",
        order_by="Transaction.created_at.desc()",
    )
