# DukaanPay AI

Autonomous Supplier Payment Assistant for Small Shops. Incursion 2027, RP-1, team DELULU HACKERS.

> **Hackathon prototype.** All payments are simulated. No real money or bank connection is used, and all data is synthetic.

## Problem
Small shops handle supplier invoices by hand, which leads to duplicate, wrong or late payments.

## Features
- Invoice scanning, with Gemini extraction or a built-in offline parser
- English, Hindi and Marathi support
- Risk checks: duplicate invoice, changed bank details, missing or exceeded purchase order, over budget, instructions hidden in invoices, low-confidence extraction
- Owner PIN approval for flagged invoices (demo PIN: `2027`)
- Audit log and simulated payments

## Tech stack
- Frontend: React, TypeScript, Vite, Express server
- Backend: Python, FastAPI, SQLAlchemy, SQLite
- AI: Google Gemini (optional)

## How it fits together
The browser app runs the risk checks and stores invoices, purchase orders and the audit log locally. When the owner approves a flagged invoice, the FastAPI backend records it and runs the mock payment.

## Requirements
- Python 3.10 or newer
- Node.js 22.18 or newer
- Git

## Quick start (Windows)
```powershell
git clone https://github.com/itz-Varad/dukaanpay-ai.git
cd dukaanpay-ai
```
Create `frontend/.env.local` containing `VITE_API_URL="http://127.0.0.1:8000"`, then run `.\start.bat`. Open http://localhost:3000.

## Manual setup (any OS)
Backend:
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```
Frontend, in a second terminal:
```bash
cd frontend
echo 'VITE_API_URL="http://127.0.0.1:8000"' > .env.local
npm install
npm run dev
```
On Windows, create `.env.local` in an editor instead of using `echo`.

**Optional AI extraction:** put `GEMINI_API_KEY=your_key` in `frontend/.env` (never commit it). Without it, the offline parser is used.

API docs: http://127.0.0.1:8000/docs

## Tests
```bash
cd backend && pytest
cd frontend && npx tsx --test src/lib/*.test.ts
```

## Deployment
- Backend: start with `uvicorn app.main:app --host 0.0.0.0 --port $PORT` and set `CORS_ORIGINS` to the frontend URL.
- Frontend: set `VITE_API_URL` to the backend URL before `npm run build`, then run `npm start` with `NODE_ENV=production`.
- SQLite data can be lost on hosts with temporary disks.

## Synthetic data
The suppliers, purchase orders and invoices are hand-written for this demo (`frontend/src/lib/syntheticData.ts`, `sample_data/synthetic/`). No real personal or business data is used. Limitations: the set is small and does not represent real invoice layouts, poor scans or handwriting.

## Known limitations
- Invoices that pass every check are auto-paid in the browser and do not reach the backend.
- The frontend and backend keep separate data and budgets.
- The PIN is a demo control, not real authentication, and the backend API has none.

## Team
Parth Baban Patil (Leader), Tanishka Raosaheb Navasare, Sharvi Pravin Shide, Varad Baburao Patil. JSPM Rajarshi Shahu College of Engineering, Pune.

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