import pytest


def get(client, deal):
    return client.get(f"/api/deals/{deal['id']}").json()


def patch(client, deal, **data):
    response = client.patch(f"/api/deals/{deal['id']}", json=data)
    assert response.status_code == 200, response.text
    return response.json()


def stage_changes(client, deal):
    """The text of each stage change logged on a deal, oldest first."""
    from sqlalchemy import select

    from backend.crm.tables import activities

    with client.app.state.engine.connect() as connection:
        rows = (
            connection.execute(
                select(activities)
                .where(activities.c.deal_id == deal["id"], activities.c.type == "stage_change")
                .order_by(activities.c.id)
            )
            .mappings()
            .all()
        )
    return [(row["from_stage"], row["to_stage"], row["description"]) for row in rows]


def test_create_read_update_and_delete(client, create):
    organization = create.organization(name="Atlas Dental")
    contact = create.contact(name="Priya Raman")
    created = create.deal(
        name="Expansion",
        organization_id=organization["id"],
        contact_id=contact["id"],
        value_cents=72_000_50,
        close_date="2027-01-15",
    )

    assert get(client, created) == created
    assert (created["organization_name"], created["contact_name"]) == ("Atlas Dental", "Priya Raman")
    assert (created["stage"], created["probability"]) == ("new", 5)
    assert created["expected_cents"] == 3_600_03  # 5% of $72,000.50, rounded to the cent

    assert patch(client, created, name="Expansion to 4 sites")["name"] == "Expansion to 4 sites"
    assert client.delete(f"/api/deals/{created['id']}").status_code == 204
    assert client.get(f"/api/deals/{created['id']}").status_code == 404


def test_filter_by_organization_and_contact(client, create):
    organization = create.organization()
    contact = create.contact()
    create.deal(name="A", organization_id=organization["id"])
    create.deal(name="B", contact_id=contact["id"])

    def names(**params):
        return [item["name"] for item in client.get("/api/deals", params=params).json()["items"]]

    assert names(organization_id=organization["id"]) == ["A"]
    assert names(contact_id=contact["id"]) == ["B"]


@pytest.mark.parametrize(
    "stage, probability",
    [("new", 5), ("qualified", 20), ("proposal", 40), ("negotiation", 70), ("won", 100), ("lost", 0)],
)
def test_a_new_deal_takes_its_stages_probability(create, stage, probability):
    assert create.deal(stage=stage)["probability"] == probability


def test_a_new_deal_goes_to_the_top_of_its_column(create):
    first = create.deal()
    second = create.deal()
    elsewhere = create.deal(stage="proposal")

    assert second["position"] == first["position"] - 1024
    assert elsewhere["position"] == 0


def test_a_probability_typed_by_hand_is_kept(client, create):
    deal = create.deal(probability=33)
    assert deal["probability"] == 33

    assert patch(client, deal, name="Renamed")["probability"] == 33
    assert patch(client, deal, stage="new")["probability"] == 33  # same stage, so no reset


def test_a_stage_change_resets_the_probability_unless_the_request_sets_one(client, create):
    deal = create.deal(probability=33)

    assert patch(client, deal, stage="qualified")["probability"] == 20
    assert patch(client, deal, stage="proposal", probability=55)["probability"] == 55


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_closing_sets_todays_close_date_unless_the_request_sets_one(client, create, stage):
    deal = create.deal(close_date="2026-09-01")
    assert patch(client, deal, stage=stage)["close_date"] == "2026-06-15"

    other = create.deal(close_date="2026-09-01")
    assert patch(client, other, stage=stage, close_date="2026-06-01")["close_date"] == "2026-06-01"


def test_reopening_keeps_the_close_date(client, create):
    deal = create.deal()
    patch(client, deal, stage="won")

    assert patch(client, deal, stage="negotiation")["close_date"] == "2026-06-15"


def test_every_stage_change_is_logged_once(client, create):
    deal = create.deal()
    assert stage_changes(client, deal) == []

    patch(client, deal, stage="proposal")
    patch(client, deal, name="No move")
    patch(client, deal, stage="negotiation")

    assert stage_changes(client, deal) == [
        ("new", "proposal", "Moved from New to Proposal"),
        ("proposal", "negotiation", "Moved from Proposal to Negotiation"),
    ]


def test_a_stage_change_outside_the_board_goes_to_the_top_of_the_new_column(client, create):
    top = create.deal(stage="qualified")
    deal = create.deal()

    assert patch(client, deal, stage="qualified")["position"] == top["position"] - 1024


@pytest.mark.parametrize(
    "field, value, message",
    [
        ("value_cents", -5, "Must be 0 or more."),
        ("probability", 101, "Must be 100 or less."),
        ("probability", -1, "Must be 0 or more."),
        ("close_date", "soon", "Enter a date."),
        ("stage", "maybe", "Choose one of the options."),
    ],
)
def test_bad_values_return_field_messages(client, create, field, value, message):
    deal = create.deal()

    response = client.patch(f"/api/deals/{deal['id']}", json={field: value})

    assert (response.status_code, response.json()) == (422, {"errors": {field: message}})


def test_an_unknown_contact_is_refused(client):
    response = client.post(
        "/api/deals", json={"name": "A", "value_cents": 1, "close_date": "2026-07-01", "contact_id": 999}
    )

    assert response.json() == {"errors": {"contact_id": "That contact no longer exists."}}
