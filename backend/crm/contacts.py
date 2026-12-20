from fastapi import APIRouter
from sqlalchemy import Connection, case, delete, func, insert, select, update

from backend import clock
from backend.crm import schemas
from backend.crm.tables import CONTACT_STATUSES, activities, contacts, deals, organizations
from backend.db import Db, exists
from backend.errors import Invalid, NotFound
from backend.listing import Listing, ListParams, list_page


def _query():
    return select(contacts, organizations.c.name.label("organization_name")).outerjoin(organizations)


def list_contacts(
    connection: Connection,
    params: ListParams,
    status: str | None = None,
    organization_id: int | None = None,
) -> dict:
    query = _query()
    if status is not None:
        query = query.where(contacts.c.status == status)
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    c = contacts.c
    return list_page(
        connection,
        query,
        params,
        search=[c.name, c.email, c.phone, c.job_title, organizations.c.name],
        sortable={
            "name": func.lower(c.name),
            "organization_name": func.lower(organizations.c.name),
            "job_title": func.lower(c.job_title),
            "email": func.lower(c.email),
            "phone": c.phone,
            # Lead, qualified, customer: the order a contact moves through.
            "status": case({status: number for number, status in enumerate(CONTACT_STATUSES)}, value=c.status),
        },
        default_sort="name",
    )


def get_contact(connection: Connection, contact_id: int) -> dict:
    row = connection.execute(_query().where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        raise NotFound("contact")
    return dict(row)


def _check_organization(connection: Connection, values: dict) -> None:
    organization_id = values.get("organization_id")
    if organization_id is not None and not exists(connection, organizations, organization_id):
        raise Invalid("organization_id", "That organization no longer exists.")


def create_contact(connection: Connection, data: schemas.ContactCreate) -> dict:
    now = clock.now()
    values = data.model_dump() | {"created_at": now, "updated_at": now}
    _check_organization(connection, values)
    new_id = connection.execute(insert(contacts).values(values)).inserted_primary_key[0]
    return get_contact(connection, new_id)


def update_contact(connection: Connection, contact_id: int, data: schemas.ContactUpdate) -> dict:
    get_contact(connection, contact_id)
    values = data.model_dump(exclude_unset=True) | {"updated_at": clock.now()}
    _check_organization(connection, values)
    connection.execute(update(contacts).where(contacts.c.id == contact_id).values(values))
    return get_contact(connection, contact_id)


def delete_impact(connection: Connection, contact_id: int) -> dict:
    get_contact(connection, contact_id)
    return {
        "deals": connection.scalar(select(func.count()).where(deals.c.contact_id == contact_id)),
        "activities": connection.scalar(select(func.count()).where(activities.c.contact_id == contact_id)),
    }


def delete_contact(connection: Connection, contact_id: int) -> None:
    result = connection.execute(delete(contacts).where(contacts.c.id == contact_id))
    if not result.rowcount:
        raise NotFound("contact")


router = APIRouter(prefix="/contacts")


@router.get("", response_model=schemas.Page[schemas.Contact])
def list_endpoint(
    db: Db,
    params: Listing,
    status: schemas.ContactStatus | None = None,
    organization_id: int | None = None,
):
    return list_contacts(db, params, status=status, organization_id=organization_id)


@router.post("", response_model=schemas.Contact, status_code=201)
def create_endpoint(db: Db, data: schemas.ContactCreate):
    return create_contact(db, data)


@router.get("/{contact_id}", response_model=schemas.Contact)
def read_endpoint(db: Db, contact_id: int):
    return get_contact(db, contact_id)


@router.patch("/{contact_id}", response_model=schemas.Contact)
def update_endpoint(db: Db, contact_id: int, data: schemas.ContactUpdate):
    return update_contact(db, contact_id, data)


@router.get("/{contact_id}/delete-impact")
def delete_impact_endpoint(db: Db, contact_id: int):
    return delete_impact(db, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_endpoint(db: Db, contact_id: int):
    delete_contact(db, contact_id)
