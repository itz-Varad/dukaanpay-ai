"""ShopSettings ORM model."""

from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


def utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


class ShopSettings(Base):
    """Stores shop-level budget and risk threshold configuration."""

    __tablename__ = "shop_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    shop_name: Mapped[str] = mapped_column(
        String(150), default="DukaanPay Demo Kirana Store", nullable=False
    )
    total_budget: Mapped[float] = mapped_column(Float, default=50000.0, nullable=False)
    available_budget: Mapped[float] = mapped_column(Float, default=50000.0, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    high_value_threshold: Mapped[float] = mapped_column(
        Float, default=15000.0, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )
