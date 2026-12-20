from datetime import datetime

from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, insert, or_, select, update

from backend import clock
from backend.crm import schemas
from backend.crm.tables import activities, contacts, deals, organizations
from backend.db import Db, exists
from backend.errors import Invalid, NotFound


def query_activities():
    """Activities with the names needed to link to their contact or deal."""
    contact_organization = organizations.alias()
    deal_organization = organizations.alias()
    return (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
            func.coalesce(contact_organization.c.name, deal_organization.c.name).label("organization_name"),
        )
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(contact_organization, contacts.c.organization_id == contact_organization.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .outerjoin(deal_organization, deals.c.organization_id == deal_organization.c.id)
    )


def to_activity(row) -> dict:
    kind = "contact" if row["contact_id"] is not None else "deal"
    record = {
        "kind": kind,
        "id": row[f"{kind}_id"],
        "name": row[f"{kind}_name"],
        "organization_name": row["organization_name"],
    }
    return dict(row) | {"record": record}


def get_activity(connection: Connection, activity_id: int) -> dict:
    row = connection.execute(query_activities().where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise NotFound("activity")
    return to_activity(row)


def _check_done(done: bool, follow_up_date) -> None:
    if done and follow_up_date is None:
        raise Invalid("done", "Only a follow-up can be marked done.")


def _insert(connection: Connection, values: dict) -> int:
    now = clock.now()
    values = {"created_at": now, "updated_at": now} | values
    return connection.execute(insert(activities).values(values)).inserted_primary_key[0]


def create_activity(connection: Connection, data: schemas.ActivityCreate) -> dict:
    for field, table, kind in [("contact_id", contacts, "contact"), ("deal_id", deals, "deal")]:
        record_id = getattr(data, field)
        if record_id is not None and not exists(connection, table, record_id):
            raise Invalid(field, f"That {kind} no longer exists.")
    _check_done(data.done, data.follow_up_date)
    values = data.model_dump()
    values["happened_at"] = data.happened_at or clock.now()
    return get_activity(connection, _insert(connection, values))


def log_stage_change(connection: Connection, deal_id: int, from_stage: str, to_stage: str, at: datetime) -> None:
    """The entry the app adds by itself when a deal changes stage."""
    _insert(
        connection,
        {
            "type": "stage_change",
            "deal_id": deal_id,
            "description": f"Moved from {from_stage.capitalize()} to {to_stage.capitalize()}",
            "happened_at": at,
            "done": False,
            "from_stage": from_stage,
            "to_stage": to_stage,
        },
    )


def _editable(connection: Connection, activity_id: int) -> dict:
    activity = get_activity(connection, activity_id)
    if activity["type"] == "stage_change":
        raise Invalid("form", "Stage changes can't be edited or deleted.")
    return activity


def update_activity(connection: Connection, activity_id: int, data: schemas.ActivityUpdate) -> dict:
    activity = _editable(connection, activity_id)
    values = data.model_dump(exclude_unset=True)
    follow_up_date = values.get("follow_up_date", activity["follow_up_date"])
    if follow_up_date is None and "done" not in values:
        values["done"] = False
    _check_done(values.get("done", activity["done"]), follow_up_date)
    values["updated_at"] = clock.now()
    connection.execute(update(activities).where(activities.c.id == activity_id).values(values))
    return get_activity(connection, activity_id)


def delete_activity(connection: Connection, activity_id: int) -> None:
    _editable(connection, activity_id)
    connection.execute(delete(activities).where(activities.c.id == activity_id))


def _timeline(connection: Connection, condition) -> list[dict]:
    query = query_activities().where(condition).order_by(activities.c.happened_at.desc(), activities.c.id.desc())
    return [to_activity(row) for row in connection.execute(query).mappings()]


def contact_timeline(connection: Connection, contact_id: int) -> list[dict]:
    """A contact's own activities and those on the deals where they are the main contact."""
    if not exists(connection, contacts, contact_id):
        raise NotFound("contact")
    led = select(deals.c.id).where(deals.c.contact_id == contact_id)
    return _timeline(connection, or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(led)))


def deal_timeline(connection: Connection, deal_id: int) -> list[dict]:
    if not exists(connection, deals, deal_id):
        raise NotFound("deal")
    return _timeline(connection, activities.c.deal_id == deal_id)


def organization_timeline(connection: Connection, organization_id: int) -> list[dict]:
    """The activities of an organization's contacts and deals."""
    if not exists(connection, organizations, organization_id):
        raise NotFound("organization")
    people = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    sales = select(deals.c.id).where(deals.c.organization_id == organization_id)
    return _timeline(connection, or_(activities.c.contact_id.in_(people), activities.c.deal_id.in_(sales)))


router = APIRouter()


@router.get("/contacts/{contact_id}/timeline", response_model=list[schemas.Activity])
def contact_timeline_endpoint(db: Db, contact_id: int):
    return contact_timeline(db, contact_id)


@router.get("/deals/{deal_id}/timeline", response_model=list[schemas.Activity])
def deal_timeline_endpoint(db: Db, deal_id: int):
    return deal_timeline(db, deal_id)


@router.get("/organizations/{organization_id}/timeline", response_model=list[schemas.Activity])
def organization_timeline_endpoint(db: Db, organization_id: int):
    return organization_timeline(db, organization_id)


@router.post("/activities", response_model=schemas.Activity, status_code=201)
def create_endpoint(db: Db, data: schemas.ActivityCreate):
    return create_activity(db, data)


@router.patch("/activities/{activity_id}", response_model=schemas.Activity)
def update_endpoint(db: Db, activity_id: int, data: schemas.ActivityUpdate):
    return update_activity(db, activity_id, data)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_endpoint(db: Db, activity_id: int):
    delete_activity(db, activity_id)
