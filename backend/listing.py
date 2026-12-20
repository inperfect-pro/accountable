"""Search, sort and paging for any table's list."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Annotated, Literal

from fastapi import Depends, Query
from sqlalchemy import ColumnElement, Connection, Select, func, or_, select

from backend.errors import Invalid


@dataclass
class ListParams:
    q: str = ""
    sort: str | None = None
    order: Literal["asc", "desc"] = "asc"
    page: int = 1
    page_size: int = 25


def _params(
    q: str = "",
    sort: str | None = None,
    order: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1, le=1_000_000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> ListParams:
    return ListParams(q=q, sort=sort, order=order, page=page, page_size=page_size)


Listing = Annotated[ListParams, Depends(_params)]


def list_page(
    connection: Connection,
    query: Select,
    params: ListParams,
    *,
    search: Sequence[ColumnElement],
    sortable: Mapping[str, ColumnElement],
    default_sort: str,
) -> dict:
    """One page of `query`, which must select an `id` column."""
    sort = params.sort or default_sort
    if sort not in sortable:
        raise Invalid("sort", "You can't sort by that column.")

    term = params.q.strip()
    if term:
        # autoescape: % and _ in the search text stand for themselves.
        query = query.where(or_(*(column.icontains(term, autoescape=True) for column in search)))

    total = connection.scalar(select(func.count()).select_from(query.subquery()))
    column = sortable[sort]
    direction = column.desc() if params.order == "desc" else column.asc()
    page = (
        query.order_by(direction.nulls_last(), query.selected_columns.id)
        .limit(params.page_size)
        .offset((params.page - 1) * params.page_size)
    )
    items = [dict(row) for row in connection.execute(page).mappings()]
    return {"items": items, "total": total, "page": params.page, "page_size": params.page_size}
