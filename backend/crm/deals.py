from datetime import date, datetime

from fastapi import APIRouter
from sqlalchemy import Connection, case, delete, func, insert, select, update

from backend import clock
from backend.crm import schemas
from backend.crm.activities import log_stage_change
from backend.crm.tables import STAGES, activities, contacts, deals, organizations
from backend.db import Db, exists
from backend.errors import Invalid, NotFound
from backend.listing import Listing, ListParams, list_page

OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")
PROBABILITY = {"new": 5, "qualified": 20, "proposal": 40, "negotiation": 70, "won": 100, "lost": 0}
POSITION_STEP = 1024


def expected_cents(value_cents: int, probability: int) -> int:
    """Value times probability, rounded half up to the cent."""
    return (value_cents * probability + 50) // 100


def to_deal(row) -> dict:
    return dict(row) | {"expected_cents": expected_cents(row["value_cents"], row["probability"])}


def query_deals():
    """Deals with the names of their organization and contact."""
    return (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
    )


def list_deals(
    connection: Connection,
    params: ListParams,
    organization_id: int | None = None,
    contact_id: int | None = None,
) -> dict:
    query = query_deals()
    if organization_id is not None:
        query = query.where(deals.c.organization_id == organization_id)
    if contact_id is not None:
        query = query.where(deals.c.contact_id == contact_id)
    d = deals.c
    result = list_page(
        connection,
        query,
        params,
        search=[d.name, organizations.c.name, contacts.c.name],
        sortable={
            "name": func.lower(d.name),
            "organization_name": func.lower(organizations.c.name),
            "contact_name": func.lower(contacts.c.name),
            "stage": case({stage: number for number, stage in enumerate(STAGES)}, value=d.stage),
            "value_cents": d.value_cents,
            "probability": d.probability,
            "expected_cents": d.value_cents * d.probability,
            "close_date": d.close_date,
        },
        default_sort="close_date",
    )
    result["items"] = [to_deal(row) for row in result["items"]]
    return result


def get_deal(connection: Connection, deal_id: int) -> dict:
    row = connection.execute(query_deals().where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound("deal")
    return to_deal(row)


def _check_links(connection: Connection, values: dict) -> None:
    for field, table, kind in [("organization_id", organizations, "organization"), ("contact_id", contacts, "contact")]:
        if values.get(field) is not None and not exists(connection, table, values[field]):
            raise Invalid(field, f"That {kind} no longer exists.")


def top_position(connection: Connection, stage: str) -> float:
    lowest = connection.scalar(select(func.min(deals.c.position)).where(deals.c.stage == stage))
    return 0 if lowest is None else lowest - POSITION_STEP


def change_stage(
    connection: Connection,
    deal: dict,
    stage: str,
    *,
    probability: int | None = None,
    close_date: date | None = None,
    at: datetime | None = None,
) -> dict:
    """Apply the stage rules and log the change.

    Returns the values to write to the deal; the caller decides its position.
    """
    values = {"stage": stage, "probability": PROBABILITY[stage] if probability is None else probability}
    if close_date is not None:
        values["close_date"] = close_date
    elif stage in CLOSED_STAGES:
        values["close_date"] = clock.today()
    log_stage_change(connection, deal["id"], deal["stage"], stage, at or clock.now())
    return values


def create_deal(connection: Connection, data: schemas.DealCreate, *, at: datetime | None = None) -> dict:
    now = at or clock.now()
    values = data.model_dump() | {"created_at": now, "updated_at": now}
    _check_links(connection, values)
    if values["probability"] is None:
        values["probability"] = PROBABILITY[data.stage]
    values["position"] = top_position(connection, data.stage)
    new_id = connection.execute(insert(deals).values(values)).inserted_primary_key[0]
    return get_deal(connection, new_id)


def update_deal(
    connection: Connection, deal_id: int, data: schemas.DealUpdate, *, at: datetime | None = None
) -> dict:
    deal = get_deal(connection, deal_id)
    values = data.model_dump(exclude_unset=True)
    _check_links(connection, values)
    if values.get("stage", deal["stage"]) != deal["stage"]:
        values["position"] = top_position(connection, values["stage"])
        values |= change_stage(
            connection,
            deal,
            values["stage"],
            probability=values.get("probability"),
            close_date=values.get("close_date"),
            at=at,
        )
    values["updated_at"] = at or clock.now()
    connection.execute(update(deals).where(deals.c.id == deal_id).values(values))
    return get_deal(connection, deal_id)


def delete_impact(connection: Connection, deal_id: int) -> dict:
    get_deal(connection, deal_id)
    return {"activities": connection.scalar(select(func.count()).where(activities.c.deal_id == deal_id))}


def delete_deal(connection: Connection, deal_id: int) -> None:
    result = connection.execute(delete(deals).where(deals.c.id == deal_id))
    if not result.rowcount:
        raise NotFound("deal")


router = APIRouter(prefix="/deals")


@router.get("", response_model=schemas.Page[schemas.Deal])
def list_endpoint(db: Db, params: Listing, organization_id: int | None = None, contact_id: int | None = None):
    return list_deals(db, params, organization_id=organization_id, contact_id=contact_id)


@router.post("", response_model=schemas.Deal, status_code=201)
def create_endpoint(db: Db, data: schemas.DealCreate):
    return create_deal(db, data)


@router.get("/{deal_id}", response_model=schemas.Deal)
def read_endpoint(db: Db, deal_id: int):
    return get_deal(db, deal_id)


@router.patch("/{deal_id}", response_model=schemas.Deal)
def update_endpoint(db: Db, deal_id: int, data: schemas.DealUpdate):
    return update_deal(db, deal_id, data)


@router.get("/{deal_id}/delete-impact")
def delete_impact_endpoint(db: Db, deal_id: int):
    return delete_impact(db, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_endpoint(db: Db, deal_id: int):
    delete_deal(db, deal_id)
