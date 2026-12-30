"""API v1 router aggregation."""

from fastapi import APIRouter

from app.api.v1 import budget, health, invoices, suppliers, transactions

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(suppliers.router)
api_router.include_router(invoices.router)
api_router.include_router(transactions.router)
api_router.include_router(budget.router)
