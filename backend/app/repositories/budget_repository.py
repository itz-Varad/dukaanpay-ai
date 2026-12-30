"""Repository for ShopSettings / Budget database operations."""

from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.models.shop_settings import ShopSettings


class BudgetRepository:
    """Data access methods for ShopSettings."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_settings(self) -> ShopSettings:
        row = self.db.query(ShopSettings).first()
        if row is None:
            app_settings = get_settings()
            row = ShopSettings(
                shop_name=app_settings.DEFAULT_SHOP_NAME,
                total_budget=app_settings.DEFAULT_SHOP_BUDGET,
                available_budget=app_settings.DEFAULT_SHOP_BUDGET,
                currency="INR",
                high_value_threshold=app_settings.HIGH_VALUE_THRESHOLD,
            )
            self.db.add(row)
            self.db.commit()
            self.db.refresh(row)
        return row

    def update(self, shop_settings: ShopSettings) -> ShopSettings:
        self.db.commit()
        self.db.refresh(shop_settings)
        return shop_settings
