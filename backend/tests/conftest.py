from datetime import UTC, date, datetime

import pytest
from fastapi.testclient import TestClient

from backend import clock, db
from backend.main import create_app

TODAY = date(2026, 6, 15)
NOW = datetime(2026, 6, 15, 12, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch):
    """Today is Jun 15, 2026 in every test. Call the returned function to move it."""

    def set_today(day: date = TODAY):
        monkeypatch.setattr(clock, "today", lambda: day)
        monkeypatch.setattr(clock, "now", lambda: datetime(day.year, day.month, day.day, 12, tzinfo=UTC))

    set_today()
    return set_today


@pytest.fixture
def database_url(tmp_path, monkeypatch):
    url = f"sqlite:///{(tmp_path / 'test.db').as_posix()}"
    monkeypatch.setenv("DATABASE_URL", url)
    return url


@pytest.fixture
def client(database_url):
    # The tables exist before the app starts, so the database isn't new and gets no sample data.
    engine = db.make_engine(database_url)
    db.create_tables(engine)
    engine.dispose()
    with TestClient(create_app(), base_url="http://localhost") as test_client:
        yield test_client


class Create:
    """Creates records through the API and returns them."""

    def __init__(self, client):
        self.client = client
        self.made = 0

    def _post(self, path, data):
        response = self.client.post(f"/api/{path}", json=data)
        assert response.status_code == 201, response.text
        return response.json()

    def _name(self, kind):
        self.made += 1
        return f"{kind} {self.made}"

    def organization(self, **data):
        return self._post("organizations", {"name": data.pop("name", None) or self._name("Organization"), **data})

    def contact(self, **data):
        return self._post("contacts", {"name": data.pop("name", None) or self._name("Contact"), **data})

    def deal(self, **data):
        return self._post(
            "deals",
            {
                "name": data.pop("name", None) or self._name("Deal"),
                "value_cents": 1_000_00,
                "close_date": "2026-09-01",
                **data,
            },
        )

    def activity(self, **data):
        return self._post("activities", {"type": "note", "description": "Spoke on the phone.", **data})


@pytest.fixture
def create(client):
    return Create(client)
