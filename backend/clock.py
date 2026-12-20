"""The only place the backend reads the time, so tests can fix it."""

from datetime import UTC, date, datetime


def today() -> date:
    """The date on this computer."""
    return date.today()


def now() -> datetime:
    return datetime.now(UTC)
