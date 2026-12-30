"""PaymentApproval ORM model."""

from datetime import datetime, timezone
from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


def utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


class PaymentApproval(Base):
    """Records shop owner approval or rejection of a payment recommendation."""

    __tablename__ = "payment_approvals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invoice_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    recommendation_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("payment_recommendations.id", ondelete="SET NULL"),
        nullable=True,
    )
    action: Mapped[str] = mapped_column(String(20), nullable=False)  # approved, rejected
    decided_by: Mapped[str] = mapped_column(
        String(100), default="shop_owner", nullable=False
    )
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    invoice = relationship("Invoice", back_populates="approvals")
    recommendation = relationship("PaymentRecommendation", back_populates="approvals")
