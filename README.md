# DukaanPay AI

An Autonomous Supplier Payment Assistant for Small Shops (Hackathon Prototype).

DukaanPay AI helps small shop owners manage supplier invoices, detect duplicates, evaluate available shop budget, generate explainable rule-based payment recommendations, record owner approvals/rejections, and execute **simulated** mock payments.

> **Disclaimer:** This is a hackathon prototype. All payment executions use a **Mock Payment Gateway** (`is_simulated=true`). No real bank transfers, UPI transactions, or live payments are performed.

---

## Backend Architecture

```text
backend/
├── app/
│   ├── api/v1/          # Versioned REST endpoints (/api/v1)
│   ├── core/            # Config, env loading, logging, exceptions
│   ├── database/        # SQLAlchemy engine, session, init_db, seed.py
│   ├── integrations/    # Modular invoice extractor (local demo + fallback) & mock payment gateway
│   ├── intelligence/    # Explainable rule-based payment decision engine
│   ├── models/          # SQLAlchemy ORM models
│   ├── repositories/    # Data access layer
│   ├── schemas/         # Pydantic v2 request/response schemas
│   ├── services/        # Business logic & workflow orchestration
│   └── main.py          # FastAPI app & lifespan initialization
├── tests/               # Pytest automated test suite (uses isolated test DB)
├── .env.example         # Sample environment configuration
└── requirements.txt     # Python dependencies
```

---

## Backend Setup

### 1. Navigate to the backend directory
```powershell
cd backend
```

### 2. Activate the virtual environment
**Windows (PowerShell):**
```powershell
.\venv\Scripts\Activate.ps1
```

**Linux / macOS:**
```bash
source venv/bin/activate
```

### 3. Install dependencies
```bash
pip install -r requirements.txt
```

### 4. Environment configuration
Copy `.env.example` to `.env` (optional — sensible defaults are built in):
```powershell
Copy-Item .env.example .env
```

### 5. Initialize & seed the demo database
```bash
python -m app.database.seed --reset
```
This creates `dukaanpay.db` and populates synthetic demo data:
- 3 suppliers (verified & unverified)
- 5 invoices (normal, overdue, high-value, over-budget, and 1 duplicate)
- 1 completed mock payment transaction

### 6. Run the backend server
```bash
uvicorn app.main:app --reload
```

- **API Base URL:** `http://127.0.0.1:8000/api/v1`
- **Swagger UI (Interactive Docs):** `http://127.0.0.1:8000/docs`
- **ReDoc:** `http://127.0.0.1:8000/redoc`

### 7. Run automated tests
Tests run against an isolated temporary SQLite database and do not modify `dukaanpay.db`:
```bash
pytest -v
```

---

## API Endpoints (`/api/v1`)

### Health
- `GET /api/v1/health` — Returns service status, app name, version, and environment.

### Suppliers
- `POST /api/v1/suppliers` — Create a supplier.
  - Request: `{"name": "Gupta Oil Mills", "phone": "+91-9000000010", "upi_id": "guptaoil@mockupi", "is_verified": true}`
  - Response (`201`): Supplier object with `id`, `created_at`, `updated_at`.
- `GET /api/v1/suppliers` — List suppliers (`skip`, `limit`).
- `GET /api/v1/suppliers/{supplier_id}` — Get a supplier by ID.
- `PATCH /api/v1/suppliers/{supplier_id}` — Update supplier fields.

### Invoices & Workflow
- `POST /api/v1/invoices` — Create an invoice manually.
  - Request: `{"supplier_id": 1, "invoice_number": "INV-101", "amount": 4500.0, "invoice_date": "2026-12-20", "due_date": "2026-12-30"}`
  - Response (`201`): Invoice object (automatically checks duplicates and validates dates/amounts).
- `POST /api/v1/invoices/upload` — Upload an invoice file (`multipart/form-data`: `file` + optional manual fallback fields `supplier_id`, `supplier_name`, `invoice_number`, `amount`, `invoice_date`, `due_date`, `notes`).
  - Response (`201`): `{"invoice": ..., "extracted_fields": ..., "validation": ...}`.
- `GET /api/v1/invoices` — List invoices (optional filters: `status`, `supplier_id`).
- `GET /api/v1/invoices/{invoice_id}` — Inspect an invoice by ID.
- `POST /api/v1/invoices/{invoice_id}/validate` — Run validation & duplicate check.
- `POST /api/v1/invoices/{invoice_id}/recommend` — Generate an explainable rule-based recommendation (`APPROVE`, `REVIEW`, or `REJECT` with `risk_level`, `confidence_score`, and `reasons`).
- `GET /api/v1/invoices/{invoice_id}/recommendations` — List recommendations for an invoice.
- `POST /api/v1/invoices/{invoice_id}/decision` — Shop owner approves or rejects an invoice.
  - Request: `{"action": "approved", "decided_by": "shop_owner", "comment": "Verified"}` (`action` is `"approved"` or `"rejected"`).
- `POST /api/v1/invoices/{invoice_id}/pay` — Execute a **simulated** mock payment (requires prior approval, non-duplicate, sufficient budget, and not already paid).
  - Request: `{"payment_method": "MOCK_UPI", "simulate_failure": false}`
  - Response (`201`): Transaction record with `reference_id` (`MOCK-TXN-...`) and `is_simulated: true`.

### Transactions
- `GET /api/v1/transactions` — List simulated transaction history (optional filters: `invoice_id`, `supplier_id`, `status`).
- `GET /api/v1/transactions/{transaction_id}` — Get a single transaction by ID.

### Shop Budget
- `GET /api/v1/budget` — View current `total_budget`, `available_budget`, and `high_value_threshold`.
- `PUT /api/v1/budget` — Update `shop_name`, `total_budget`, `available_budget`, or `high_value_threshold`.

---

## End-to-End Demo Workflow

1. **Check budget:** `GET /api/v1/budget`
2. **Create a supplier:** `POST /api/v1/suppliers`
3. **Upload or create an invoice:** `POST /api/v1/invoices/upload` (e.g., using `sample_data/synthetic/sample_invoice_sharma.txt`) or `POST /api/v1/invoices`
4. **Generate recommendation:** `POST /api/v1/invoices/{id}/recommend` — inspect `decision` and `reasons`
5. **Approve or reject:** `POST /api/v1/invoices/{id}/decision` with `{"action": "approved"}`
6. **Execute mock payment:** `POST /api/v1/invoices/{id}/pay`
7. **Verify transaction history & updated budget:** `GET /api/v1/transactions` and `GET /api/v1/budget`
