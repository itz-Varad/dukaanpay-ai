"""Database seeding script for DukaanPay AI synthetic demo data."""

import argparse
from datetime import date, timedelta

from app.core.logging import get_logger, setup_logging
from app.database.base import Base
from app.database.session import SessionLocal, engine, init_db
from app.models.shop_settings import ShopSettings
from app.schemas.approval import ApprovalCreate
from app.schemas.invoice import InvoiceCreate
from app.schemas.supplier import SupplierCreate
from app.schemas.transaction import PaymentExecuteRequest
from app.services.invoice_service import InvoiceService
from app.services.payment_service import PaymentService
from app.services.recommendation_service import RecommendationService
from app.services.supplier_service import SupplierService

logger = get_logger(__name__)


def seed_demo_data(reset: bool = False) -> None:
    """Populate the database with synthetic demo suppliers, invoices, and budget scenarios."""
    setup_logging()

    if reset:
        logger.info("Resetting database tables...")
        import app.models  # noqa: F401

        Base.metadata.drop_all(bind=engine)

    init_db(create_default_settings=True)

    with SessionLocal() as db:
        supplier_svc = SupplierService(db)
        if supplier_svc.list_suppliers(limit=1) and not reset:
            logger.info("Database already contains data. Use --reset to re-seed.")
            return

        # Configure demo shop budget
        settings = db.query(ShopSettings).first()
        if settings:
            settings.shop_name = "DukaanPay Demo Kirana Store"
            settings.total_budget = 50000.0
            settings.available_budget = 50000.0
            settings.high_value_threshold = 15000.0
            db.commit()

        today = date.today()

        # 1. Create synthetic suppliers
        s1 = supplier_svc.create_supplier(
            SupplierCreate(
                name="Sharma Wholesale Grains",
                phone="+91-9000000001",
                email="billing@sharmagrains.example",
                gst_number="27AABCS1429B1Z1",
                upi_id="sharmagrains@mockupi",
                bank_account_last4="1122",
                is_verified=True,
                notes="Primary grain & staples distributor (synthetic)",
            )
        )
        s2 = supplier_svc.create_supplier(
            SupplierCreate(
                name="Patel Dairy & Beverages",
                phone="+91-9000000002",
                email="accounts@pateldairy.example",
                gst_number="24AABCP9876C1Z2",
                upi_id="pateldairy@mockupi",
                bank_account_last4="3344",
                is_verified=True,
                notes="Daily dairy & beverages (synthetic)",
            )
        )
        s3 = supplier_svc.create_supplier(
            SupplierCreate(
                name="Metro Spice Traders",
                phone="+91-9000000003",
                email="orders@metrospices.example",
                gst_number="29AABCM5544D1Z3",
                upi_id="metrospices@mockupi",
                bank_account_last4="5566",
                is_verified=False,
                notes="New unverified supplier (synthetic)",
            )
        )

        invoice_svc = InvoiceService(db)
        rec_svc = RecommendationService(db)
        pay_svc = PaymentService(db)

        # 2. Invoice 1: Normal invoice -> approved & paid (populates transaction history)
        inv1 = invoice_svc.create_invoice(
            InvoiceCreate(
                supplier_id=s1.id,
                invoice_number="INV-2026-001",
                amount=8500.0,
                invoice_date=today - timedelta(days=10),
                due_date=today - timedelta(days=1),
                notes="Overdue grain restock",
            )
        )
        rec_svc.generate_recommendation(inv1.id)
        pay_svc.approve_or_reject_invoice(
            inv1.id,
            ApprovalCreate(action="approved", decided_by="owner_demo", comment="Approved overdue bill"),
        )
        pay_svc.execute_mock_payment(inv1.id, PaymentExecuteRequest(payment_method="MOCK_UPI"))

        # 3. Invoice 2: Duplicate of INV-2026-001 -> should be flagged duplicate & REJECT
        inv2_dup = invoice_svc.create_invoice(
            InvoiceCreate(
                supplier_id=s1.id,
                invoice_number="INV-2026-001",
                amount=8500.0,
                invoice_date=today - timedelta(days=2),
                due_date=today + timedelta(days=5),
                notes="Accidental duplicate upload",
            )
        )
        rec_svc.generate_recommendation(inv2_dup.id)

        # 4. Invoice 3: Due soon, normal amount -> APPROVE recommendation, awaiting owner decision
        inv3 = invoice_svc.create_invoice(
            InvoiceCreate(
                supplier_id=s2.id,
                invoice_number="PATEL-104",
                amount=6200.0,
                invoice_date=today - timedelta(days=4),
                due_date=today + timedelta(days=2),
                notes="Weekly dairy supply",
            )
        )
        rec_svc.generate_recommendation(inv3.id)

        # 5. Invoice 4: High value & unverified supplier -> REVIEW recommendation
        inv4 = invoice_svc.create_invoice(
            InvoiceCreate(
                supplier_id=s3.id,
                invoice_number="METRO-77",
                amount=18500.0,
                invoice_date=today - timedelta(days=1),
                due_date=today + timedelta(days=14),
                notes="Bulk festival spice order",
            )
        )
        rec_svc.generate_recommendation(inv4.id)

        # 6. Invoice 5: Exceeds remaining budget (41,500) -> REJECT recommendation
        inv5 = invoice_svc.create_invoice(
            InvoiceCreate(
                supplier_id=s1.id,
                invoice_number="INV-2026-099",
                amount=60000.0,
                invoice_date=today,
                due_date=today + timedelta(days=20),
                notes="Large warehouse order exceeding budget",
            )
        )
        rec_svc.generate_recommendation(inv5.id)

        logger.info("Seeded 3 suppliers, 5 invoices (including 1 duplicate & 1 paid mock transaction).")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed DukaanPay AI demo database.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Drop and recreate all tables before seeding.",
    )
    args = parser.parse_args()
    seed_demo_data(reset=args.reset)
