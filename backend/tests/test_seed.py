import itertools
from collections import Counter
from datetime import timedelta

import pytest
from sqlalchemy import func, insert, select

from backend import db, seed
from backend.crm.deals import OPEN_STAGES
from backend.crm.tables import activities, contacts, deals, organizations
from backend.tests.conftest import NOW, TODAY


@pytest.fixture
def engine(database_url):
    engine = db.make_engine(database_url)
    yield engine
    engine.dispose()


def rows(engine, query):
    with engine.connect() as connection:
        return [dict(row) for row in connection.execute(query).mappings()]


def test_the_sample_counts_and_their_mix(engine):
    counts = seed.reset(engine)

    assert 15 <= counts["organizations"] <= 18
    assert (counts["contacts"], counts["deals"]) == (45, 40)
    assert 110 <= counts["activities"] <= 130
    assert len({row["industry"] for row in rows(engine, select(organizations))}) >= 6
    assert Counter(row["status"] for row in rows(engine, select(contacts))) == {
        "lead": 20,
        "qualified": 12,
        "customer": 13,
    }

    all_deals = rows(engine, select(deals))
    stages = Counter(deal["stage"] for deal in all_deals)
    assert set(stages) == {*OPEN_STAGES, "won", "lost"}
    assert (stages["won"], stages["lost"]) == (14, 8)
    open_deals = [deal for deal in all_deals if deal["stage"] in OPEN_STAGES]
    assert sum(deal["close_date"] < TODAY for deal in open_deals) == 4
    assert sum(deal["close_date"] > TODAY + timedelta(days=60) for deal in open_deals) >= 3
    for stage in ["won", "lost"]:
        closed = [deal["close_date"] for deal in all_deals if deal["stage"] == stage]
        assert any(TODAY - timedelta(days=30) <= day <= TODAY for day in closed), stage
        assert all(TODAY - timedelta(days=365) <= day <= TODAY for day in closed), stage
    assert all(200_000 <= deal["value_cents"] <= 12_000_000 for deal in all_deals)

    due = [
        row["follow_up_date"] for row in rows(engine, select(activities)) if row["follow_up_date"] and not row["done"]
    ]
    assert sum(day < TODAY for day in due) == 4
    assert sum(TODAY <= day <= TODAY + timedelta(days=7) for day in due) == 6


def test_every_deal_past_new_has_a_history_that_leads_to_its_stage(engine):
    seed.reset(engine)
    changes = rows(
        engine,
        select(activities)
        .where(activities.c.type == "stage_change")
        .order_by(activities.c.happened_at, activities.c.id),
    )
    created_later = 0
    lost_from = set()

    for deal in rows(engine, select(deals)):
        history = [change for change in changes if change["deal_id"] == deal["id"]]
        if deal["stage"] == "new":
            assert history == []
            continue
        assert history, deal["name"]
        assert history[-1]["to_stage"] == deal["stage"], deal["name"]
        for first, second in itertools.pairwise(history):
            assert first["to_stage"] == second["from_stage"], deal["name"]
        assert all(deal["created_at"] <= change["happened_at"] <= NOW for change in history), deal["name"]
        if deal["stage"] in ("won", "lost"):
            assert history[-1]["happened_at"].astimezone().date() == deal["close_date"], deal["name"]
        created_later += history[0]["from_stage"] != "new"
        if deal["stage"] == "lost":
            lost_from.add(history[-1]["from_stage"])

    assert created_later >= 3
    assert {"proposal", "negotiation"} <= lost_from
    assert all(row["happened_at"] <= NOW for row in rows(engine, select(activities)))


def test_reset_empties_the_database_first(engine):
    first = seed.reset(engine)
    with engine.begin() as connection:
        connection.execute(insert(organizations).values(name="Extra", created_at=NOW, updated_at=NOW))

    again = seed.reset(engine)

    assert again == first
    assert not rows(engine, select(organizations).where(organizations.c.name == "Extra"))


def test_the_large_data_set_has_its_counts_and_is_the_same_every_time(engine):
    counts = seed.reset(engine, large=True)
    assert counts == {"organizations": 1000, "contacts": 5000, "deals": 2000, "activities": 20000}

    def snapshot():
        return [
            rows(engine, select(table).order_by(table.c.id).limit(50))
            for table in (organizations, contacts, deals, activities)
        ]

    first = snapshot()
    stages = Counter(deal["stage"] for deal in rows(engine, select(deals)))
    assert [stages[stage] for stage in OPEN_STAGES] == [200] * 4
    with engine.connect() as connection:
        recent = connection.scalar(
            select(func.count()).where(
                deals.c.stage.in_(["won", "lost"]), deals.c.close_date >= TODAY - timedelta(days=30)
            )
        )
        not_done = select(func.count()).where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        assert 50 <= recent <= 70
        assert 270 <= connection.scalar(not_done) <= 330
        assert connection.scalar(not_done.where(activities.c.follow_up_date < TODAY)) > 0

    seed.reset(engine, large=True)
    assert snapshot() == first


def test_the_command_prints_the_counts_and_the_database(database_url, capsys):
    seed.main([])

    output = capsys.readouterr().out
    assert "45 contacts" in output
    assert database_url in output
