import pytest
from sqlalchemy import select

from backend.crm.tables import activities


@pytest.mark.parametrize("kind", ["note", "call", "email"])
def test_log_on_a_contact_or_a_deal(create, kind):
    contact = create.contact(name="Sam Okafor")
    deal = create.deal(name="Staff scheduling")

    on_contact = create.activity(type=kind, contact_id=contact["id"])
    on_deal = create.activity(type=kind, deal_id=deal["id"], follow_up_date="2026-06-20")

    assert on_contact["record"] == {
        "kind": "contact",
        "id": contact["id"],
        "name": "Sam Okafor",
        "organization_name": None,
    }
    assert on_contact["happened_at"] == "2026-06-15T12:00:00Z"
    assert (on_deal["record"]["kind"], on_deal["follow_up_date"], on_deal["done"]) == ("deal", "2026-06-20", False)


def test_a_time_is_stored_and_returned_in_utc(create):
    contact = create.contact()

    logged = create.activity(contact_id=contact["id"], happened_at="2026-06-14T09:30:00+02:00")

    assert logged["happened_at"] == "2026-06-14T07:30:00Z"


def test_exactly_one_of_contact_and_deal_is_needed(client, create):
    contact = create.contact()
    deal = create.deal()
    for links in [{}, {"contact_id": contact["id"], "deal_id": deal["id"]}]:
        response = client.post("/api/activities", json={"type": "note", "description": "A", **links})
        assert response.json() == {"errors": {"form": "Choose either a contact or a deal."}}


def test_a_description_is_required(client, create):
    contact = create.contact()

    response = client.post("/api/activities", json={"type": "note", "description": " ", "contact_id": contact["id"]})

    assert response.json() == {"errors": {"description": "This field is required."}}


def test_done_needs_a_follow_up_date(client, create):
    contact = create.contact()
    refused = {"errors": {"done": "Only a follow-up can be marked done."}}

    response = client.post(
        "/api/activities", json={"type": "note", "description": "A", "contact_id": contact["id"], "done": True}
    )
    assert response.json() == refused

    logged = create.activity(contact_id=contact["id"])
    assert client.patch(f"/api/activities/{logged['id']}", json={"done": True}).json() == refused


def test_edit_and_delete(client, create):
    contact = create.contact()
    logged = create.activity(contact_id=contact["id"], follow_up_date="2026-06-20")
    path = f"/api/activities/{logged['id']}"

    edited = client.patch(path, json={"type": "call", "description": "Rang back.", "done": True}).json()
    assert (edited["type"], edited["description"], edited["done"]) == ("call", "Rang back.", True)

    # Removing the follow-up date also removes "done".
    cleared = client.patch(path, json={"follow_up_date": None}).json()
    assert (cleared["follow_up_date"], cleared["done"]) == (None, False)

    assert client.delete(path).status_code == 204
    assert client.delete(path).status_code == 404


def test_a_stage_change_cannot_be_made_edited_or_deleted_by_hand(client, create):
    deal = create.deal()
    response = client.post("/api/activities", json={"type": "stage_change", "description": "A", "deal_id": deal["id"]})
    assert response.status_code == 422

    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    with client.app.state.engine.connect() as connection:
        entry = connection.scalar(select(activities.c.id).where(activities.c.type == "stage_change"))

    for response in [
        client.patch(f"/api/activities/{entry}", json={"description": "B"}),
        client.delete(f"/api/activities/{entry}"),
    ]:
        assert response.status_code == 422
        assert response.json() == {"errors": {"form": "Stage changes can't be edited or deleted."}}


def timeline(client, path, record):
    response = client.get(f"/api/{path}/{record['id']}/timeline")
    assert response.status_code == 200, response.text
    return response.json()


def texts(entries):
    return [entry["description"] for entry in entries]


@pytest.fixture
def history(create):
    organization = create.organization(name="Harbor Logistics")
    priya = create.contact(name="Priya Raman", organization_id=organization["id"])
    other = create.contact(name="Someone else")
    renewal = create.deal(name="Renewal", organization_id=organization["id"], contact_id=priya["id"])
    stranger = create.deal(name="Elsewhere", contact_id=other["id"])
    create.activity(contact_id=priya["id"], description="on contact", happened_at="2026-06-10T09:00:00Z")
    create.activity(deal_id=renewal["id"], description="on deal", happened_at="2026-06-12T09:00:00Z")
    create.activity(deal_id=stranger["id"], description="unrelated", happened_at="2026-06-13T09:00:00Z")
    create.activity(contact_id=priya["id"], description="earliest", happened_at="2026-06-01T09:00:00Z")
    return {"organization": organization, "priya": priya, "renewal": renewal}


def test_a_contacts_timeline_includes_the_deals_they_lead_newest_first(client, history):
    entries = timeline(client, "contacts", history["priya"])

    assert texts(entries) == ["on deal", "on contact", "earliest"]
    assert entries[0]["record"] == {
        "kind": "deal",
        "id": history["renewal"]["id"],
        "name": "Renewal",
        "organization_name": "Harbor Logistics",
    }
    assert entries[1]["record"]["kind"] == "contact"


def test_a_deals_timeline_has_only_its_own(client, history):
    assert texts(timeline(client, "deals", history["renewal"])) == ["on deal"]


def test_an_organizations_timeline_covers_its_contacts_and_deals(client, history):
    assert texts(timeline(client, "organizations", history["organization"])) == ["on deal", "on contact", "earliest"]


def test_the_timeline_of_a_missing_record_is_a_404(client):
    for path in ["organizations", "contacts", "deals"]:
        assert client.get(f"/api/{path}/999/timeline").status_code == 404
