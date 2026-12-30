"""Business logic for shop budget and settings."""

from sqlalchemy.orm import Session

from app.core.exceptions import BudgetExceededError, ValidationError
from app.models.shop_settings import ShopSettings
from app.repositories.budget_repository import BudgetRepository
from app.schemas.budget import BudgetUpdate


class BudgetService:
    """Service for evaluating and updating shop budget."""

    def __init__(self, db: Session) -> None:
        self.repo = BudgetRepository(db)

    def get_budget(self) -> ShopSettings:
        return self.repo.get_settings()

    def update_budget(self, data: BudgetUpdate) -> ShopSettings:
        settings = self.repo.get_settings()
        updates = data.model_dump(exclude_unset=True)

        new_total = updates.get("total_budget", settings.total_budget)
        new_available = updates.get("available_budget", settings.available_budget)

        # If total_budget increased and available_budget wasn't explicitly set,
        # keep available_budget unchanged unless it exceeds total_budget.
        if new_available > new_total:
            raise ValidationError(
                "Available budget cannot exceed total budget."
            )

        for key, value in updates.items():
            setattr(settings, key, value)

        return self.repo.update(settings)

    def check_budget(self, amount: float) -> bool:
        settings = self.repo.get_settings()
        return settings.available_budget >= amount

    def deduct_budget(self, amount: float) -> ShopSettings:
        settings = self.repo.get_settings()
        if amount > settings.available_budget:
            raise BudgetExceededError(
                f"Insufficient budget: required INR {amount:,.2f}, "
                f"available INR {settings.available_budget:,.2f}."
            )
        settings.available_budget = round(settings.available_budget - amount, 2)
        return self.repo.update(settings)
