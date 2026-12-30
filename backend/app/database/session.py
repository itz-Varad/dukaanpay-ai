"""Database engine, session management, and initialization."""

from collections.abc import Generator
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.database.base import Base

settings = get_settings()

_connect_args = (
    {"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}
)

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=_connect_args,
    echo=False,
    future=True,
)


@event.listens_for(Engine, "connect")
def _set_sqlite_pragma(dbapi_connection, connection_record) -> None:
    """Enable foreign key constraints for SQLite connections."""
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("PRAGMA foreign_keys=ON")
    except Exception:
        pass
    finally:
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db(target_engine: Engine | None = None, create_default_settings: bool = True) -> None:
    """Create all database tables and ensure default shop settings exist."""
    # Import all models so SQLAlchemy registers them on Base.metadata
    import app.models  # noqa: F401
    from app.models.shop_settings import ShopSettings

    bind_engine = target_engine or engine
    Base.metadata.create_all(bind=bind_engine)

    if create_default_settings:
        local_session = sessionmaker(
            autocommit=False, autoflush=False, bind=bind_engine, future=True
        )
        with local_session() as db:
            existing = db.query(ShopSettings).first()
            if existing is None:
                default_settings = ShopSettings(
                    shop_name=settings.DEFAULT_SHOP_NAME,
                    total_budget=settings.DEFAULT_SHOP_BUDGET,
                    available_budget=settings.DEFAULT_SHOP_BUDGET,
                    currency="INR",
                    high_value_threshold=settings.HIGH_VALUE_THRESHOLD,
                )
                db.add(default_settings)
                db.commit()
