"""Application configuration and environment management."""

import os
from functools import lru_cache
from pathlib import Path
from dotenv import load_dotenv

# Load .env from backend/ or repository root if present
_BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(_BASE_DIR / ".env")
load_dotenv()


class Settings:
    """Central application settings loaded from environment variables."""

    def __init__(self) -> None:
        self.APP_NAME: str = os.getenv("APP_NAME", "DukaanPay AI")
        self.APP_VERSION: str = os.getenv("APP_VERSION", "1.0.0")
        self.ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
        self.API_V1_PREFIX: str = os.getenv("API_V1_PREFIX", "/api/v1")
        self.DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./dukaanpay.db")
        self.DEFAULT_SHOP_NAME: str = os.getenv(
            "DEFAULT_SHOP_NAME", "DukaanPay Demo Kirana Store"
        )
        self.DEFAULT_SHOP_BUDGET: float = float(
            os.getenv("DEFAULT_SHOP_BUDGET", "50000.0")
        )
        self.HIGH_VALUE_THRESHOLD: float = float(
            os.getenv("HIGH_VALUE_THRESHOLD", "15000.0")
        )
        self.UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", "./uploads")
        self.LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
