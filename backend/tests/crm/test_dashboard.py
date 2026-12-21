"""A small data set with answers worked out by hand. Today is Jun 15, 2026."""

from datetime import date

import pytest


def dashboard(client):
    response = client.get("/api/dashboard")
    assert response.status_code == 200, response.text
    return response.json()


def move(client, deal, *stages, **last):
    for index, stage in enumerate(stages):
        body = {"stage": stage, **(last if index == len(stages) - 1 else {})}
        assert client.patch(f"/api/deals/{deal['id']}", json=body).status_code == 200


def dollars(number):
    return number * 100


@pytest.fixture
def deals(client, create, fixed_clock):
    # Older than 12 months: left out of the funnel.
    fixed_clock(date(2025, 6, 14))
    create.deal(name="ancient", stage="negotiation", value_cents=dollars(999_000), close_date="2026-12-01")
    fixed_clock()

    # Open
    create.deal(name="new", value_cents=dollars(1_000))  # 5%
    create.deal(name="created qualified", stage="qualified", value_cents=dollars(2_000))  # 20%
    proposal = create.deal(name="proposal", value_cents=dollars(4_000))
    move(client, proposal, "proposal")  # 40%
    back = create.deal(name="moved back", value_cents=dollars(8_000))
    move(client, back, "negotiation", "qualified")  # 20%, but reached Negotiation

    # Lost at Proposal, this month
    lost = create.deal(name="lost at proposal", stage="proposal", value_cents=dollars(16_000))
    move(client, lost, "lost", close_date="2026-06-02")
    # Created already lost: it only ever counts at New.
    create.deal(name="created lost", stage="lost", value_cents=dollars(32_000), close_date="2026-03-20")

    # Won
    create.deal(name="won on the 1st", stage="won", value_cents=dollars(100), close_date="2026-06-01")
    create.deal(name="won on the 30th", stage="won", value_cents=dollars(200), close_date="2026-06-30")
    create.deal(name="won May 31", stage="won", value_cents=dollars(400), close_date="2026-05-31")
    create.deal(name="won May 1", stage="won", value_cents=dollars(800), close_date="2026-05-01")
    create.deal(name="won last July", stage="won", value_cents=dollars(1_600), close_date="2025-07-01")
    create.deal(name="won last June", stage="won", value_cents=dollars(3_200), close_date="2025-06-30")


def test_open_figures_and_stage_bar(client, deals):
    data = dashboard(client)

    # ancient 999,000@70% + new 1,000@5% + qualified 2,000@20% + proposal 4,000@40% + moved back 8,000@20%
    expected = 699_300 + 50 + 400 + 1_600 + 1_600
    assert data["open"] == {"count": 5, "value_cents": dollars(1_014_000), "expected_cents": dollars(expected)}
    assert data["stages"] == [
        {"stage": "new", "count": 1, "value_cents": dollars(1_000), "expected_cents": dollars(50)},
        {"stage": "qualified", "count": 2, "value_cents": dollars(10_000), "expected_cents": dollars(2_000)},
        {"stage": "proposal", "count": 1, "value_cents": dollars(4_000), "expected_cents": dollars(1_600)},
        {"stage": "negotiation", "count": 1, "value_cents": dollars(999_000), "expected_cents": dollars(699_300)},
    ]


def test_revenue_won_this_month_and_last(client, deals):
    data = dashboard(client)

    # Jun 30 is still to come, so only Jun 1 counts this month.
    assert data["won_this_month_cents"] == dollars(100)
    assert data["won_last_month_cents"] == dollars(1_200)


@pytest.mark.parametrize(
    "today, this_month, last_month",
    [(date(2026, 6, 1), 100, 1_200), (date(2026, 6, 30), 300, 1_200), (date(2026, 7, 1), 0, 300)],
)
def test_months_on_their_first_and_last_day(client, deals, fixed_clock, today, this_month, last_month):
    fixed_clock(today)

    data = dashboard(client)

    assert (data["won_this_month_cents"], data["won_last_month_cents"]) == (dollars(this_month), dollars(last_month))


def test_win_rate_over_the_last_90_days(client, deals):
    data = dashboard(client)

    # 90 days back is Mar 17. Won: Jun 1, May 31, May 1. Lost: Jun 2, Mar 20. Jun 30 is still to come.
    assert (data["won_90_days"], data["lost_90_days"], data["win_rate"]) == (3, 2, 0.6)


def test_win_rate_is_null_without_closed_deals(client, create):
    create.deal()

    assert dashboard(client)["win_rate"] is None


def test_twelve_months_with_zeros_for_empty_ones(client, deals):
    months = dashboard(client)["months"]

    assert [month["month"] for month in months] == [
        "2025-07",
        "2025-08",
        "2025-09",
        "2025-10",
        "2025-11",
        "2025-12",
        "2026-01",
        "2026-02",
        "2026-03",
        "2026-04",
        "2026-05",
        "2026-06",
    ]
    by_month = {month["month"]: (month["revenue_cents"], month["won"], month["lost"]) for month in months}
    assert by_month["2025-07"] == (dollars(1_600), 1, 0)
    assert by_month["2025-08"] == (0, 0, 0)
    assert by_month["2026-03"] == (0, 0, 1)
    assert by_month["2026-05"] == (dollars(1_200), 2, 0)
    # The win on Jun 30 is still to come.
    assert by_month["2026-06"] == (dollars(100), 1, 1)


def test_the_funnel_counts_the_furthest_stage_each_recent_deal_reached(client, deals):
    funnel = dashboard(client)["funnel"]

    won = 100 + 200 + 400 + 800 + 1_600 + 3_200
    # New: every deal but the ancient one.
    new = 1_000 + 2_000 + 4_000 + 8_000 + 16_000 + 32_000 + won
    qualified = 2_000 + 4_000 + 8_000 + 16_000 + won
    proposal = 4_000 + 8_000 + 16_000 + won
    negotiation = 8_000 + won
    assert [(band["stage"], band["count"], band["value_cents"]) for band in funnel] == [
        ("new", 12, dollars(new)),
        ("qualified", 10, dollars(qualified)),
        ("proposal", 9, dollars(proposal)),
        ("negotiation", 7, dollars(negotiation)),
        ("won", 6, dollars(won)),
    ]
    assert funnel[0]["share"] is None
    assert funnel[1]["share"] == pytest.approx(qualified / new)
    assert funnel[4]["share"] == pytest.approx(won / negotiation)


def test_an_empty_database_has_an_empty_funnel(client):
    assert [(band["value_cents"], band["share"]) for band in dashboard(client)["funnel"]] == [(0, None)] * 5


def test_follow_ups_are_grouped_by_day_without_done_ones(client, create):
    contact = create.contact()
    for name, day in [
        ("yesterday", "2026-06-14"),
        ("today", "2026-06-15"),
        ("tomorrow", "2026-06-16"),
        ("day 7", "2026-06-22"),
        ("day 8", "2026-06-23"),
    ]:
        create.activity(contact_id=contact["id"], description=name, follow_up_date=day)
    create.activity(contact_id=contact["id"], description="done", follow_up_date="2026-06-14", done=True)
    create.activity(contact_id=contact["id"], description="no follow-up")

    groups = dashboard(client)["follow_ups"]

    assert {key: [entry["description"] for entry in entries] for key, entries in groups.items()} == {
        "overdue": ["yesterday"],
        "today": ["today"],
        "next_7_days": ["tomorrow", "day 7"],
    }


def test_recent_activity_is_the_latest_20(client, create):
    contact = create.contact()
    for day in range(1, 23):
        create.activity(contact_id=contact["id"], description=f"day {day}", happened_at=f"2026-05-{day:02}T09:00:00Z")

    recent = dashboard(client)["recent"]

    assert [entry["description"] for entry in recent] == [f"day {day}" for day in range(22, 2, -1)]
