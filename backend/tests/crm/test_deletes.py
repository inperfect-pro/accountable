"""The database is a real file, so these also prove that foreign keys are switched on."""

from sqlalchemy import func, select

from backend.crm.tables import activities


def activity_count(client):
    with client.app.state.engine.connect() as connection:
        return connection.scalar(select(func.count()).select_from(activities))


def impact(client, path, record):
    return client.get(f"/api/{path}/{record['id']}/delete-impact").json()


def test_deleting_an_organization_unlinks_its_contacts_and_deals(client, create):
    organization = create.organization()
    contact = create.contact(organization_id=organization["id"])
    create.contact(organization_id=organization["id"])
    deal = create.deal(organization_id=organization["id"])

    assert impact(client, "organizations", organization) == {"contacts": 2, "deals": 1}
    client.delete(f"/api/organizations/{organization['id']}")

    assert client.get(f"/api/contacts/{contact['id']}").json()["organization_id"] is None
    assert client.get(f"/api/deals/{deal['id']}").json()["organization_id"] is None


def test_deleting_a_contact_unlinks_their_deals_and_deletes_their_activities(client, create):
    contact = create.contact()
    deal = create.deal(contact_id=contact["id"])
    create.activity(contact_id=contact["id"])
    create.activity(contact_id=contact["id"])
    create.activity(deal_id=deal["id"])

    assert impact(client, "contacts", contact) == {"deals": 1, "activities": 2}
    client.delete(f"/api/contacts/{contact['id']}")

    assert client.get(f"/api/deals/{deal['id']}").json()["contact_id"] is None
    assert activity_count(client) == 1  # the deal keeps its own


def test_deleting_a_deal_deletes_its_activities(client, create):
    deal = create.deal()
    create.activity(deal_id=deal["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})

    assert impact(client, "deals", deal) == {"activities": 2}
    client.delete(f"/api/deals/{deal['id']}")

    assert activity_count(client) == 0


def test_delete_impact_of_a_missing_record_is_a_404(client):
    for path in ["organizations", "contacts", "deals"]:
        assert client.get(f"/api/{path}/999/delete-impact").status_code == 404
