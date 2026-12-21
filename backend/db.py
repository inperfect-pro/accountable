from collections.abc import Iterator
from datetime import UTC
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import (
    Connection,
    DateTime,
    Engine,
    MetaData,
    Table,
    TypeDecorator,
    create_engine,
    event,
    insert,
    make_url,
    select,
)

from backend import config

metadata = MetaData()


class UTCDateTime(TypeDecorator):
    """A moment, stored in UTC and always read back with its time zone."""

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        value = value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)
        return value.replace(tzinfo=None) if dialect.name == "sqlite" else value

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def _sqlite_file(url: str) -> Path | None:
    parsed = make_url(url)
    if parsed.get_backend_name() != "sqlite" or parsed.database in (None, "", ":memory:"):
        return None
    return Path(parsed.database)


def _switch_on_foreign_keys(dbapi_connection, connection_record) -> None:
    """SQLAlchemy's recipe for SQLite, which leaves foreign keys off unless each connection asks."""
    autocommit = dbapi_connection.autocommit
    # The driver ignores the PRAGMA inside a transaction.
    dbapi_connection.autocommit = True
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()
    dbapi_connection.autocommit = autocommit


def make_engine(url: str | None = None) -> Engine:
    url = url or config.database_url()
    connect_args = {}
    path = _sqlite_file(url)
    is_sqlite = make_url(url).get_backend_name() == "sqlite"
    if is_sqlite:
        # FastAPI may open and use a request's connection on different threads.
        connect_args["check_same_thread"] = False
    if path is not None:
        path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(url, connect_args=connect_args)
    if is_sqlite:
        event.listen(engine, "connect", _switch_on_foreign_keys)
    return engine


def database_is_new(url: str) -> bool:
    """Ask before anything connects: connecting creates an SQLite file."""
    path = _sqlite_file(url)
    return path is not None and not path.exists()


def create_tables(engine: Engine) -> None:
    metadata.create_all(engine)


def exists(connection: Connection, table: Table, record_id: int) -> bool:
    return connection.scalar(select(table.c.id).where(table.c.id == record_id)) is not None


def insert_row(connection: Connection, table: Table, values: dict) -> int:
    """Insert one row and return its new id."""
    key = connection.execute(insert(table).values(values)).inserted_primary_key
    # SQLAlchemy only leaves it out for a statement that inserts many rows.
    assert key is not None
    return key[0]


def _connection(request: Request) -> Iterator[Connection]:
    with request.app.state.engine.begin() as connection:
        yield connection


# One connection and one transaction for each request, committed before the response is sent.
Db = Annotated[Connection, Depends(_connection, scope="function")]
