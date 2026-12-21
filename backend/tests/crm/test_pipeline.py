import itertools

import pytest


def move(client, deal, stage, before=None, after=None):
    """Drop a deal between `before`, the card above, and `after`, the card below."""
    return client.post(
        f"/api/deals/{deal['id']}/move",
        json={"stage": stage, "before_id": before and before["id"], "after_id": after and after["id"]},
    )


def column(client, stage):
    """Deal names in a stage, top card first."""
    deals = client.get("/api/deals", params={"page_size": 100, "sort": "name"}).json()["items"]
    return [deal["name"] for deal in sorted(deals, key=lambda deal: deal["position"]) if deal["stage"] == stage]


@pytest.fixture
def board(create):
    # Each new deal goes on top, so create bottom first.
    cards = {name: create.deal(name=name) for name in ["c", "b", "a"]}
    cards["x"] = create.deal(name="x", stage="proposal")
    return cards


def test_moves_keep_their_order_when_read_back(client, board):
    a, b, c, x = (board[name] for name in "abcx")

    assert move(client, c, "new", before=a, after=b).status_code == 200
    assert column(client, "new") == ["a", "c", "b"]

    move(client, b, "new", after=a)  # to the top
    assert column(client, "new") == ["b", "a", "c"]

    move(client, b, "new", before=c)  # to the bottom
    assert column(client, "new") == ["a", "c", "b"]

    move(client, x, "new", before=a, after=c)
    assert column(client, "new") == ["a", "x", "c", "b"]

    move(client, a, "negotiation")  # an empty column
    assert column(client, "negotiation") == ["a"]
    assert column(client, "new") == ["x", "c", "b"]


def test_40_drops_into_the_same_gap_keep_the_order(client, create):
    bottom = create.deal(name="bottom")
    top = create.deal(name="top")
    expected_middle = []
    previous = bottom
    for number in range(40):
        card = create.deal(name=f"card {number}", stage="proposal")
        # Always just below the top card, above the one dropped last time.
        assert move(client, card, "new", before=top, after=previous).status_code == 200
        previous = card
        expected_middle.insert(0, card["name"])

    assert column(client, "new") == ["top", *expected_middle, "bottom"]
    positions = sorted(deal["position"] for deal in client.get("/api/deals", params={"page_size": 100}).json()["items"])
    assert min(second - first for first, second in itertools.pairwise(positions)) >= 0.000001


@pytest.mark.parametrize("side", ["before", "after"])
def test_a_neighbour_from_another_stage_is_refused(client, board, side):
    response = move(client, board["a"], "new", **{side: board["x"]})

    assert response.status_code == 422
    assert "form" in response.json()["errors"]
    assert column(client, "new") == ["a", "b", "c"]


def test_neighbours_in_the_wrong_order_are_refused(client, board):
    def positions():
        return sorted(deal["position"] for deal in client.get("/api/deals").json()["items"])

    before = positions()

    # The card above is really the bottom one, and the card below the top one: a stale board.
    response = move(client, board["x"], "new", before=board["c"], after=board["a"])

    assert response.status_code == 422
    assert "form" in response.json()["errors"]
    assert column(client, "new") == ["a", "b", "c"]
    assert positions() == before


def test_moving_to_another_column_changes_the_probability_and_logs_it(client, board):
    moved = move(client, board["a"], "proposal", after=board["x"]).json()

    assert (moved["stage"], moved["probability"]) == ("proposal", 40)
    assert logged(client) == ["Moved from New to Proposal"]


def test_moving_to_won_closes_the_deal_today(client, board):
    assert move(client, board["a"], "won").json()["close_date"] == "2026-06-15"


def test_moving_within_a_column_changes_neither(client, board):
    client.patch(f"/api/deals/{board['a']['id']}", json={"probability": 33})

    moved = move(client, board["a"], "new", before=board["c"]).json()

    assert moved["probability"] == 33
    assert logged(client) == []


def logged(client):
    from sqlalchemy import select

    from backend.crm.tables import activities

    with client.app.state.engine.connect() as connection:
        return list(connection.scalars(select(activities.c.description).order_by(activities.c.id)))


def fetch_board(client):
    response = client.get("/api/pipeline")
    assert response.status_code == 200, response.text
    return {column["stage"]: [deal["name"] for deal in column["deals"]] for column in response.json()["columns"]}


def test_the_board_has_the_six_stages_with_deals_in_position_order(client, board):
    move(client, board["c"], "new", after=board["a"])

    columns = fetch_board(client)

    assert list(columns) == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert columns["new"] == ["c", "a", "b"]
    assert columns["proposal"] == ["x"]


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_and_lost_show_only_the_last_30_days(client, create, stage):
    create.deal(name="day 0", stage=stage, close_date="2026-06-15")
    create.deal(name="day 30", stage=stage, close_date="2026-05-16")
    create.deal(name="day 31", stage=stage, close_date="2026-05-15")
    create.deal(name="tomorrow", stage=stage, close_date="2026-06-16")
    create.deal(name="old but open", close_date="2025-01-01")

    columns = fetch_board(client)

    assert sorted(columns[stage]) == ["day 0", "day 30"]
    assert columns["new"] == ["old but open"]
