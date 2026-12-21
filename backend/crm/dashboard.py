"""Every dashboard figure in one response."""

from datetime import date, timedelta

from fastapi import APIRouter
from sqlalchemy import Connection, select

from backend import clock
from backend.crm import schemas
from backend.crm.activities import query_activities, to_activity
from backend.crm.deals import OPEN_STAGES, expected_cents
from backend.crm.tables import activities, deals
from backend.db import Db

FUNNEL_STAGES = ("new", "qualified", "proposal", "negotiation", "won")
RECENT = 20


def _totals(rows) -> dict:
    return {
        "count": len(rows),
        "value_cents": sum(row.value_cents for row in rows),
        "expected_cents": sum(expected_cents(row.value_cents, row.probability) for row in rows),
    }


def _month(day: date) -> str:
    return f"{day.year}-{day.month:02}"


def _months_ending(today: date, count: int) -> list[str]:
    last = today.year * 12 + today.month - 1
    return [f"{number // 12}-{number % 12 + 1:02}" for number in range(last - count + 1, last + 1)]


def _monthly(closed, today: date) -> list[dict]:
    months = {month: {"revenue_cents": 0, "won": 0, "lost": 0} for month in _months_ending(today, 12)}
    for deal in closed:
        totals = months.get(_month(deal.close_date))
        if totals is None:
            continue
        totals[deal.stage] += 1
        if deal.stage == "won":
            totals["revenue_cents"] += deal.value_cents
    return [{"month": month} | totals for month, totals in months.items()]


def _a_year_before(day: date) -> date:
    # Feb 29 has no twin the year before.
    return day.replace(year=day.year - 1, day=28 if (day.month, day.day) == (2, 29) else day.day)


def _funnel(connection: Connection, rows, today: date) -> list[dict]:
    """The value of recently created deals at each stage they have ever reached."""
    since = _a_year_before(today)
    recent = [row for row in rows if row.created_at.astimezone().date() >= since]

    rank = {stage: number for number, stage in enumerate(FUNNEL_STAGES)}
    furthest = {row.id: rank.get(row.stage, 0) for row in recent}
    changes = select(activities.c.deal_id, activities.c.from_stage, activities.c.to_stage).where(
        activities.c.type == "stage_change"
    )
    for change in connection.execute(changes):
        if change.deal_id in furthest:
            reached = max(rank.get(change.from_stage, 0), rank.get(change.to_stage, 0))
            furthest[change.deal_id] = max(furthest[change.deal_id], reached)

    bands = []
    previous = None
    for number, stage in enumerate(FUNNEL_STAGES):
        there = [row for row in recent if furthest[row.id] >= number]
        value = sum(row.value_cents for row in there)
        bands.append(
            {"stage": stage, "count": len(there), "value_cents": value, "share": value / previous if previous else None}
        )
        previous = value
    return bands


def _follow_ups(connection: Connection, today: date) -> dict:
    query = (
        query_activities()
        .where(
            activities.c.follow_up_date <= today + timedelta(days=7),
            activities.c.done.is_(False),
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    groups = {"overdue": [], "today": [], "next_7_days": []}
    for row in connection.execute(query).mappings():
        day = row["follow_up_date"]
        group = "overdue" if day < today else "today" if day == today else "next_7_days"
        groups[group].append(to_activity(row))
    return groups


def _recent(connection: Connection) -> list[dict]:
    query = query_activities().order_by(activities.c.happened_at.desc(), activities.c.id.desc()).limit(RECENT)
    return [to_activity(row) for row in connection.execute(query).mappings()]


def dashboard(connection: Connection) -> dict:
    today = clock.today()
    rows = connection.execute(
        select(
            deals.c.id,
            deals.c.stage,
            deals.c.value_cents,
            deals.c.probability,
            deals.c.close_date,
            deals.c.created_at,
        )
    ).all()
    open_deals = [row for row in rows if row.stage in OPEN_STAGES]
    # A close date still to come isn't counted yet, as on the board's Won and Lost columns.
    closed = [row for row in rows if row.stage not in OPEN_STAGES and row.close_date <= today]

    months = _monthly(closed, today)
    last_90 = [row for row in closed if today - timedelta(days=90) <= row.close_date]
    won_90 = sum(row.stage == "won" for row in last_90)

    return {
        "open": _totals(open_deals),
        "stages": [
            {"stage": stage, **_totals([row for row in open_deals if row.stage == stage])} for stage in OPEN_STAGES
        ],
        "won_this_month_cents": months[-1]["revenue_cents"],
        "won_last_month_cents": months[-2]["revenue_cents"],
        "won_90_days": won_90,
        "lost_90_days": len(last_90) - won_90,
        "win_rate": won_90 / len(last_90) if last_90 else None,
        "months": months,
        "funnel": _funnel(connection, rows, today),
        "follow_ups": _follow_ups(connection, today),
        "recent": _recent(connection),
    }


router = APIRouter()


@router.get("/dashboard", response_model=schemas.Dashboard)
def dashboard_endpoint(db: Db):
    return dashboard(db)
