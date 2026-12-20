from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, insert, select, update

from backend import clock
from backend.crm import schemas
from backend.crm.deals import OPEN_STAGES
from backend.crm.tables import contacts, deals, organizations
from backend.db import Db
from backend.errors import NotFound
from backend.listing import Listing, ListParams, list_page


def _query():
    open_deals = (deals.c.organization_id == organizations.c.id) & deals.c.stage.in_(OPEN_STAGES)
    contact_count = select(func.count()).where(contacts.c.organization_id == organizations.c.id).scalar_subquery()
    open_deal_count = select(func.count()).where(open_deals).scalar_subquery()
    open_value = select(func.coalesce(func.sum(deals.c.value_cents), 0)).where(open_deals).scalar_subquery()
    columns = {
        "contact_count": contact_count,
        "open_deal_count": open_deal_count,
        "open_value_cents": open_value,
    }
    return select(organizations, *(column.label(name) for name, column in columns.items())), columns


def list_organizations(connection: Connection, params: ListParams) -> dict:
    query, counts = _query()
    c = organizations.c
    return list_page(
        connection,
        query,
        params,
        search=[c.name, c.industry, c.website],
        sortable={
            "name": func.lower(c.name),
            "industry": func.lower(c.industry),
            "website": func.lower(c.website),
            **counts,
        },
        default_sort="name",
    )


def get_organization(connection: Connection, organization_id: int) -> dict:
    query, _ = _query()
    row = connection.execute(query.where(organizations.c.id == organization_id)).mappings().first()
    if row is None:
        raise NotFound("organization")
    return dict(row)


def create_organization(connection: Connection, data: schemas.OrganizationCreate) -> dict:
    now = clock.now()
    values = data.model_dump() | {"created_at": now, "updated_at": now}
    new_id = connection.execute(insert(organizations).values(values)).inserted_primary_key[0]
    return get_organization(connection, new_id)


def update_organization(connection: Connection, organization_id: int, data: schemas.OrganizationUpdate) -> dict:
    get_organization(connection, organization_id)
    values = data.model_dump(exclude_unset=True) | {"updated_at": clock.now()}
    connection.execute(update(organizations).where(organizations.c.id == organization_id).values(values))
    return get_organization(connection, organization_id)


def delete_impact(connection: Connection, organization_id: int) -> dict:
    organization = get_organization(connection, organization_id)
    deal_count = select(func.count()).where(deals.c.organization_id == organization_id)
    return {"contacts": organization["contact_count"], "deals": connection.scalar(deal_count)}


def delete_organization(connection: Connection, organization_id: int) -> None:
    result = connection.execute(delete(organizations).where(organizations.c.id == organization_id))
    if not result.rowcount:
        raise NotFound("organization")


router = APIRouter(prefix="/organizations")


@router.get("", response_model=schemas.Page[schemas.Organization])
def list_endpoint(db: Db, params: Listing):
    return list_organizations(db, params)


@router.post("", response_model=schemas.Organization, status_code=201)
def create_endpoint(db: Db, data: schemas.OrganizationCreate):
    return create_organization(db, data)


@router.get("/{organization_id}", response_model=schemas.Organization)
def read_endpoint(db: Db, organization_id: int):
    return get_organization(db, organization_id)


@router.patch("/{organization_id}", response_model=schemas.Organization)
def update_endpoint(db: Db, organization_id: int, data: schemas.OrganizationUpdate):
    return update_organization(db, organization_id, data)


@router.get("/{organization_id}/delete-impact")
def delete_impact_endpoint(db: Db, organization_id: int):
    return delete_impact(db, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_endpoint(db: Db, organization_id: int):
    delete_organization(db, organization_id)
