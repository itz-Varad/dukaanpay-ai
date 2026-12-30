"""Mock payment gateway for simulated hackathon transactions."""

from dataclasses import dataclass
from datetime import datetime, timezone
import uuid


@dataclass
class MockPaymentResult:
    """Result of a simulated payment attempt."""

    reference_id: str
    status: str  # "paid" or "failed"
    is_simulated: bool = True
    failure_reason: str | None = None


class MockPaymentGateway:
    """
    Simulated payment processor for DukaanPay AI prototype.

    IMPORTANT: This does NOT execute real bank transfers, UPI transactions,
    or live payments. Every transaction is marked is_simulated=True.
    """

    def execute_payment(
        self,
        amount: float,
        currency: str,
        payment_method: str = "MOCK_UPI",
        simulate_failure: bool = False,
    ) -> MockPaymentResult:
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
        short_id = uuid.uuid4().hex[:8].upper()
        reference_id = f"MOCK-TXN-{timestamp}-{short_id}"

        if simulate_failure:
            return MockPaymentResult(
                reference_id=reference_id,
                status="failed",
                is_simulated=True,
                failure_reason="Simulated payment gateway failure requested for testing.",
            )

        return MockPaymentResult(
            reference_id=reference_id,
            status="paid",
            is_simulated=True,
            failure_reason=None,
        )
