"""Pytest fixtures using an isolated SQLite test database."""

from collections.abc import Generator
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.database.base import Base
from app.database.session import get_db, init_db
from app.main import create_app


@pytest.fixture()
def test_db_session(tmp_path: Path) -> Generator[sessionmaker, None, None]:
    """Create a fresh isolated SQLite database for each test."""
    db_file = tmp_path / "test_dukaanpay.db"
    test_engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
        future=True,
    )

    @event.listens_for(Engine, "connect")
    def _set_pragma(dbapi_conn, _record) -> None:
        cursor = dbapi_conn.cursor()
        try:
            cursor.execute("PRAGMA foreign_keys=ON")
        finally:
            cursor.close()

    init_db(target_engine=test_engine, create_default_settings=True)
    TestingSessionLocal = sessionmaker(
        autocommit=False, autoflush=False, bind=test_engine, future=True
    )

    yield TestingSessionLocal

    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


@pytest.fixture()
def client(test_db_session: sessionmaker) -> Generator[TestClient, None, None]:
    """Return a FastAPI TestClient wired to the isolated test database."""
    app = create_app()

    def _override_get_db() -> Generator[Session, None, None]:
        db = test_db_session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db

    # Do not use lifespan's default-DB init_db; test_db_session already initialized test_engine
    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
