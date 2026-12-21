"""Request and response models.

In the update models a field left out stays as it is. A required field has a None
default, which Pydantic does not check, but sending null is refused with the message
a wrong value would get.
"""

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, Field, StringConstraints, model_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
ContactStatus = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


def _blank_to_none(value):
    return (value.strip() or None) if isinstance(value, str) else value


def _email(value: str | None) -> str | None:
    if value and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", value):
        raise ValueError("Enter an email address like name@company.com.")
    return value


MAX_CENTS = 10**13


def _at_most_max(cents: int) -> int:
    # Said in dollars: the form asks for dollars, not cents.
    if cents > MAX_CENTS:
        raise ValueError(f"Enter an amount up to ${MAX_CENTS // 100:,}.")
    return cents


Required = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Text = Annotated[str | None, BeforeValidator(_blank_to_none)]
Email = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_email)]
Cents = Annotated[int, Field(ge=0), AfterValidator(_at_most_max)]
Probability = Annotated[int, Field(ge=0, le=100)]


def _refuse_null(message: str) -> BeforeValidator:
    def check(value):
        if value is None:
            raise ValueError(message)
        return value

    return BeforeValidator(check)


NotNull = _refuse_null("This field is required.")
NotNullChoice = _refuse_null("Choose one of the options.")


class OrganizationCreate(BaseModel):
    name: Required
    website: Text = None
    industry: Text = None
    notes: Text = None


class OrganizationUpdate(BaseModel):
    name: Annotated[Required | None, NotNull] = None
    website: Text = None
    industry: Text = None
    notes: Text = None


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    contact_count: int
    open_deal_count: int
    open_value_cents: int


class ContactCreate(BaseModel):
    name: Required
    email: Email = None
    phone: Text = None
    job_title: Text = None
    organization_id: int | None = None
    status: ContactStatus = "lead"


class ContactUpdate(BaseModel):
    name: Annotated[Required | None, NotNull] = None
    email: Email = None
    phone: Text = None
    job_title: Text = None
    organization_id: int | None = None
    status: Annotated[ContactStatus | None, NotNullChoice] = None


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: ContactStatus
    created_at: datetime
    updated_at: datetime


class DealCreate(BaseModel):
    name: Required
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage = "new"
    value_cents: Cents
    probability: Probability | None = None
    close_date: date


class DealUpdate(BaseModel):
    name: Annotated[Required | None, NotNull] = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Annotated[Stage | None, NotNullChoice] = None
    value_cents: Annotated[Cents | None, NotNull] = None
    probability: Annotated[Probability | None, NotNull] = None
    close_date: Annotated[date | None, NotNull] = None


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value_cents: int
    probability: int
    expected_cents: int
    close_date: date
    position: float
    created_at: datetime
    updated_at: datetime


class DealMove(BaseModel):
    """Where a card was dropped: `before_id` is the card above, `after_id` the card below."""

    stage: Stage
    before_id: int | None = None
    after_id: int | None = None


class Column(BaseModel):
    stage: Stage
    deals: list[Deal]


class Board(BaseModel):
    columns: list[Column]


class ActivityCreate(BaseModel):
    type: ActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: Required
    happened_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False

    @model_validator(mode="after")
    def one_record(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("Choose either a contact or a deal.")
        return self


class ActivityUpdate(BaseModel):
    type: Annotated[ActivityType | None, NotNullChoice] = None
    description: Annotated[Required | None, NotNull] = None
    happened_at: Annotated[datetime | None, NotNull] = None
    follow_up_date: date | None = None
    done: Annotated[bool | None, NotNull] = None


class RecordLink(BaseModel):
    """The contact or deal an activity belongs to."""

    kind: Literal["contact", "deal"]
    id: int
    name: str
    organization_name: str | None


class Activity(BaseModel):
    id: int
    type: Literal["note", "call", "email", "stage_change"]
    contact_id: int | None
    deal_id: int | None
    record: RecordLink
    description: str
    happened_at: datetime
    follow_up_date: date | None
    done: bool
    from_stage: Stage | None
    to_stage: Stage | None


class Totals(BaseModel):
    count: int
    value_cents: int
    expected_cents: int


class StageTotals(Totals):
    stage: Stage


class Month(BaseModel):
    month: str
    revenue_cents: int
    won: int
    lost: int


class FunnelBand(BaseModel):
    stage: Stage
    count: int
    value_cents: int
    share: float | None


class FollowUps(BaseModel):
    overdue: list[Activity]
    today: list[Activity]
    next_7_days: list[Activity]


class Dashboard(BaseModel):
    open: Totals
    stages: list[StageTotals]
    won_this_month_cents: int
    won_last_month_cents: int
    won_90_days: int
    lost_90_days: int
    win_rate: float | None
    months: list[Month]
    funnel: list[FunnelBand]
    follow_ups: FollowUps
    recent: list[Activity]


class Page[Item](BaseModel):
    items: list[Item]
    total: int
    page: int
    page_size: int
