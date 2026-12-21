"""The board: card positions and moves."""

from datetime import datetime, timedelta

from fastapi import APIRouter
from sqlalchemy import Connection, or_, select, update

from backend import clock
from backend.crm import schemas
from backend.crm.deals import OPEN_STAGES, POSITION_STEP, change_stage, get_deal, query_deals, to_deal
from backend.crm.tables import STAGES, deals
from backend.db import Db
from backend.errors import Invalid

MIN_GAP = 0.000001
# Won and Lost show the deals closed this many days back.
CLOSED_DAYS = 30


def board(connection: Connection) -> dict:
    """Every stage with its cards, top first. The browser works out the totals."""
    today = clock.today()
    since = today - timedelta(days=CLOSED_DAYS)
    query = (
        query_deals()
        .where(or_(deals.c.stage.in_(OPEN_STAGES), deals.c.close_date.between(since, today)))
        .order_by(deals.c.position, deals.c.id)
    )
    columns = {stage: [] for stage in STAGES}
    for row in connection.execute(query).mappings():
        columns[row["stage"]].append(to_deal(row))
    return {"columns": [{"stage": stage, "deals": cards} for stage, cards in columns.items()]}


def _position_of(connection: Connection, deal_id: int | None, stage: str, moving_id: int) -> float | None:
    """The position of the card next to the drop point, if there is one."""
    if deal_id is None:
        return None
    row = connection.execute(select(deals.c.stage, deals.c.position).where(deals.c.id == deal_id)).first()
    if row is None or row.stage != stage or deal_id == moving_id:
        raise Invalid("form", "The board has changed. Refresh the page and move the card again.")
    return row.position


def _renumber(connection: Connection, stage: str, moving_id: int) -> None:
    query = (
        select(deals.c.id)
        .where(deals.c.stage == stage, deals.c.id != moving_id)
        .order_by(deals.c.position, deals.c.id)
    )
    for number, deal_id in enumerate(connection.scalars(query).all()):
        connection.execute(update(deals).where(deals.c.id == deal_id).values(position=number * POSITION_STEP))


def _between(above: float | None, below: float | None) -> float:
    if above is not None and below is not None:
        return (above + below) / 2
    if above is not None:
        return above + POSITION_STEP
    if below is not None:
        return below - POSITION_STEP
    return 0


def move_deal(
    connection: Connection, deal_id: int, move: schemas.DealMove, *, at: datetime | None = None
) -> dict:
    deal = get_deal(connection, deal_id)

    def neighbours():
        return (
            _position_of(connection, move.before_id, move.stage, deal_id),
            _position_of(connection, move.after_id, move.stage, deal_id),
        )

    def in_order(above: float | None, below: float | None) -> None:
        # The card above must sit higher than the card below: anything else comes from a stale board.
        if above is not None and below is not None and above > below:
            raise Invalid("form", "The board has changed. Refresh the page and move the card again.")

    above, below = neighbours()
    in_order(above, below)
    if above is not None and below is not None and below - above < MIN_GAP:
        _renumber(connection, move.stage, deal_id)
        above, below = neighbours()
        in_order(above, below)

    values = {} if move.stage == deal["stage"] else change_stage(connection, deal, move.stage, at=at)
    values |= {"position": _between(above, below), "updated_at": at or clock.now()}
    connection.execute(update(deals).where(deals.c.id == deal_id).values(values))
    return get_deal(connection, deal_id)


router = APIRouter()


@router.get("/pipeline", response_model=schemas.Board)
def board_endpoint(db: Db):
    return board(db)


@router.post("/deals/{deal_id}/move", response_model=schemas.Deal)
def move_endpoint(db: Db, deal_id: int, move: schemas.DealMove):
    return move_deal(db, deal_id, move)
