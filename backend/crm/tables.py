from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    and_,
    or_,
)

from backend.db import UTCDateTime, metadata

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
CONTACT_STATUSES = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email", "stage_change")


def _id() -> Column:
    return Column("id", Integer, primary_key=True)


def _timestamps() -> tuple[Column, Column]:
    return (
        Column("created_at", UTCDateTime, nullable=False),
        Column("updated_at", UTCDateTime, nullable=False),
    )


def _link(name: str, target: str, ondelete: str) -> Column:
    return Column(name, Integer, ForeignKey(target, ondelete=ondelete), index=True)


organizations = Table(
    "organizations",
    metadata,
    _id(),
    Column("name", String, nullable=False, index=True),
    Column("website", String, index=True),
    Column("industry", String, index=True),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    _id(),
    Column("name", String, nullable=False, index=True),
    Column("email", String, index=True),
    Column("phone", String, index=True),
    Column("job_title", String, index=True),
    _link("organization_id", "organizations.id", "SET NULL"),
    Column("status", String, nullable=False, index=True),
    *_timestamps(),
)
contacts.append_constraint(CheckConstraint(contacts.c.status.in_(CONTACT_STATUSES), name="contact_status"))

deals = Table(
    "deals",
    metadata,
    _id(),
    Column("name", String, nullable=False, index=True),
    _link("organization_id", "organizations.id", "SET NULL"),
    _link("contact_id", "contacts.id", "SET NULL"),
    Column("stage", String, nullable=False, index=True),
    Column("value_cents", BigInteger, nullable=False, index=True),
    Column("probability", Integer, nullable=False, index=True),
    Column("close_date", Date, nullable=False, index=True),
    Column("position", Float(53), nullable=False),
    *_timestamps(),
)
deals.append_constraint(CheckConstraint(deals.c.stage.in_(STAGES), name="deal_stage"))
deals.append_constraint(CheckConstraint(deals.c.probability.between(0, 100), name="deal_probability"))
deals.append_constraint(CheckConstraint(deals.c.value_cents >= 0, name="deal_value"))
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)

activities = Table(
    "activities",
    metadata,
    _id(),
    Column("type", String, nullable=False),
    _link("contact_id", "contacts.id", "CASCADE"),
    _link("deal_id", "deals.id", "CASCADE"),
    Column("description", Text, nullable=False),
    Column("happened_at", UTCDateTime, nullable=False, index=True),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False),
    Column("from_stage", String),
    Column("to_stage", String),
    *_timestamps(),
)
activities.append_constraint(CheckConstraint(activities.c.type.in_(ACTIVITY_TYPES), name="activity_type"))
activities.append_constraint(
    CheckConstraint(
        or_(
            and_(activities.c.contact_id.is_not(None), activities.c.deal_id.is_(None)),
            and_(activities.c.contact_id.is_(None), activities.c.deal_id.is_not(None)),
        ),
        name="activity_of_one_record",
    )
)
Index("ix_activities_follow_up", activities.c.follow_up_date, activities.c.done)
