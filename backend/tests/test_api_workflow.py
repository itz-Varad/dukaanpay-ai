"""Automated end-to-end tests for DukaanPay AI backend."""

from datetime import date, timedelta
from fastapi.testclient import TestClient


def test_startup_and_health(client: TestClient) -> None:
    root_res = client.get("/")
    assert root_res.status_code == 200
    assert root_res.json()["app"] == "DukaanPay AI"

    health_res = client.get("/api/v1/health")
    assert health_res.status_code == 200
    body = health_res.json()
    assert body["status"] == "ok"
    assert body["app"] == "DukaanPay AI"


def test_supplier_crud(client: TestClient) -> None:
    create_res = client.post(
        "/api/v1/suppliers",
        json={
            "name": "Gupta Oil Mills",
            "phone": "+91-9000000010",
            "upi_id": "guptaoil@mockupi",
            "is_verified": True,
        },
    )
    assert create_res.status_code == 201
    supplier = create_res.json()
    assert supplier["name"] == "Gupta Oil Mills"

    list_res = client.get("/api/v1/suppliers")
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    get_res = client.get(f"/api/v1/suppliers/{supplier['id']}")
    assert get_res.status_code == 200
    assert get_res.json()["upi_id"] == "guptaoil@mockupi"

    patch_res = client.patch(
        f"/api/v1/suppliers/{supplier['id']}",
        json={"is_verified": False},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["is_verified"] is False

    missing_res = client.get("/api/v1/suppliers/9999")
    assert missing_res.status_code == 404


def test_invoice_upload_and_retrieval(client: TestClient) -> None:
    sup = client.post(
        "/api/v1/suppliers",
        json={"name": "Sharma Wholesale Grains", "is_verified": True},
    ).json()

    sample_text = (
        "Supplier: Sharma Wholesale Grains\n"
        "Invoice Number: SHARMA-501\n"
        "Invoice Date: 2026-12-20\n"
        "Due Date: 2026-12-30\n"
        "Amount: INR 3500.00\n"
    ).encode("utf-8")

    upload_res = client.post(
        "/api/v1/invoices/upload",
        files={"file": ("invoice_sharma.txt", sample_text, "text/plain")},
    )
    assert upload_res.status_code == 201
    data = upload_res.json()
    assert data["invoice"]["invoice_number"] == "SHARMA-501"
    assert data["invoice"]["amount"] == 3500.0
    assert data["validation"]["is_valid"] is True

    list_res = client.get("/api/v1/invoices")
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1


def test_duplicate_detection_blocks_approval_and_payment(client: TestClient) -> None:
    sup = client.post(
        "/api/v1/suppliers",
        json={"name": "Patel Dairy", "is_verified": True},
    ).json()
    today = date.today()

    payload = {
        "supplier_id": sup["id"],
        "invoice_number": "PATEL-001",
        "amount": 2500.0,
        "invoice_date": today.isoformat(),
        "due_date": (today + timedelta(days=7)).isoformat(),
    }
    first = client.post("/api/v1/invoices", json=payload)
    assert first.status_code == 201
    assert first.json()["is_duplicate"] is False

    second = client.post("/api/v1/invoices", json=payload)
    assert second.status_code == 201
    dup = second.json()
    assert dup["is_duplicate"] is True
    assert dup["status"] == "duplicate"
    assert dup["duplicate_of_invoice_id"] == first.json()["id"]

    rec_res = client.post(f"/api/v1/invoices/{dup['id']}/recommend")
    assert rec_res.status_code == 201
    assert rec_res.json()["decision"] == "REJECT"
    assert rec_res.json()["risk_level"] == "HIGH"

    approve_res = client.post(
        f"/api/v1/invoices/{dup['id']}/decision",
        json={"action": "approved"},
    )
    assert approve_res.status_code == 409

    pay_res = client.post(f"/api/v1/invoices/{dup['id']}/pay", json={})
    assert pay_res.status_code == 409


def test_budget_checks_and_recommendation(client: TestClient) -> None:
    budget_res = client.put(
        "/api/v1/budget",
        json={"total_budget": 10000.0, "available_budget": 5000.0},
    )
    assert budget_res.status_code == 200
    assert budget_res.json()["available_budget"] == 5000.0

    sup = client.post(
        "/api/v1/suppliers",
        json={"name": "Big Vendor", "is_verified": True},
    ).json()
    today = date.today()
    inv = client.post(
        "/api/v1/invoices",
        json={
            "supplier_id": sup["id"],
            "invoice_number": "BIG-900",
            "amount": 7500.0,
            "invoice_date": today.isoformat(),
            "due_date": (today + timedelta(days=5)).isoformat(),
        },
    ).json()

    rec = client.post(f"/api/v1/invoices/{inv['id']}/recommend").json()
    assert rec["decision"] == "REJECT"
    assert any("exceeds available shop budget" in r for r in rec["reasons"])

    # Even if owner manually approves, payment execution must check available budget
    client.post(f"/api/v1/invoices/{inv['id']}/decision", json={"action": "approved"})
    pay_res = client.post(f"/api/v1/invoices/{inv['id']}/pay", json={})
    assert pay_res.status_code == 400

    # Failed payment attempt is recorded in transaction history
    txns = client.get(f"/api/v1/transactions?invoice_id={inv['id']}").json()
    assert len(txns) == 1
    assert txns[0]["status"] == "failed"
    assert txns[0]["is_simulated"] is True


def test_full_approval_mock_payment_and_double_payment_prevention(
    client: TestClient,
) -> None:
    sup = client.post(
        "/api/v1/suppliers",
        json={"name": "Verified Supplier", "is_verified": True},
    ).json()
    today = date.today()
    inv = client.post(
        "/api/v1/invoices",
        json={
            "supplier_id": sup["id"],
            "invoice_number": "VER-100",
            "amount": 4000.0,
            "invoice_date": today.isoformat(),
            "due_date": (today + timedelta(days=3)).isoformat(),
        },
    ).json()

    # Cannot pay before approval
    unapproved_pay = client.post(f"/api/v1/invoices/{inv['id']}/pay", json={})
    assert unapproved_pay.status_code == 400

    # Generate recommendation -> APPROVE
    rec = client.post(f"/api/v1/invoices/{inv['id']}/recommend").json()
    assert rec["decision"] == "APPROVE"
    assert len(rec["reasons"]) >= 1

    # Approve
    approval = client.post(
        f"/api/v1/invoices/{inv['id']}/decision",
        json={"action": "approved", "decided_by": "shop_owner"},
    )
    assert approval.status_code == 201
    assert approval.json()["action"] == "approved"

    # Execute mock payment
    pay_res = client.post(
        f"/api/v1/invoices/{inv['id']}/pay",
        json={"payment_method": "MOCK_UPI"},
    )
    assert pay_res.status_code == 201
    txn = pay_res.json()
    assert txn["status"] == "paid"
    assert txn["is_simulated"] is True
    assert txn["reference_id"].startswith("MOCK-TXN-")

    # Budget deducted (default 50000 - 4000 = 46000)
    budget = client.get("/api/v1/budget").json()
    assert budget["available_budget"] == 46000.0

    # Double payment prevented
    second_pay = client.post(f"/api/v1/invoices/{inv['id']}/pay", json={})
    assert second_pay.status_code == 400

    # Transaction history shows the paid transaction
    history = client.get("/api/v1/transactions").json()
    assert len(history) == 1
    assert history[0]["reference_id"] == txn["reference_id"]


def test_rejected_invoice_cannot_be_paid(client: TestClient) -> None:
    sup = client.post(
        "/api/v1/suppliers",
        json={"name": "Unverified Spice Co", "is_verified": False},
    ).json()
    today = date.today()
    inv = client.post(
        "/api/v1/invoices",
        json={
            "supplier_id": sup["id"],
            "invoice_number": "SPICE-12",
            "amount": 20000.0,
            "invoice_date": today.isoformat(),
            "due_date": (today + timedelta(days=10)).isoformat(),
        },
    ).json()

    rec = client.post(f"/api/v1/invoices/{inv['id']}/recommend").json()
    assert rec["decision"] == "REVIEW"

    reject_res = client.post(
        f"/api/v1/invoices/{inv['id']}/decision",
        json={"action": "rejected", "comment": "Too expensive"},
    )
    assert reject_res.status_code == 201

    pay_res = client.post(f"/api/v1/invoices/{inv['id']}/pay", json={})
    assert pay_res.status_code == 400
