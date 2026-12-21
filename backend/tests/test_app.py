from fastapi.testclient import TestClient

from backend.main import create_app


def test_health_answers(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_a_request_for_another_host_name_is_refused(client, create):
    create.organization(name="Private Ltd")

    response = client.get("/api/organizations", headers={"host": "attacker.example:8000"})

    assert response.status_code == 400
    assert "Private Ltd" not in response.text


def test_localhost_and_127_0_0_1_with_a_port_are_served(client):
    for host in ("localhost:5173", "127.0.0.1:8000"):
        assert client.get("/api/health", headers={"host": host}).status_code == 200


def test_validation_errors_name_each_field_in_plain_english(client):
    response = client.post("/api/deals", json={"name": "  ", "value_cents": -1})

    assert response.status_code == 422
    assert response.json() == {
        "errors": {
            "name": "This field is required.",
            "value_cents": "Must be 0 or more.",
            "close_date": "This field is required.",
        }
    }


def test_a_value_over_the_limit_is_refused_in_dollars(client):
    response = client.post("/api/deals", json={"name": "Big", "value_cents": 10**13 + 1, "close_date": "2026-07-01"})

    assert response.status_code == 422
    assert response.json() == {"errors": {"value_cents": "Enter an amount up to $100,000,000,000."}}


def test_a_missing_record_is_a_404(client):
    response = client.get("/api/contacts/999")

    assert response.status_code == 404
    assert response.json() == {"errors": {"form": "This contact no longer exists."}}


def test_data_written_through_one_app_is_read_by_a_new_one(client, create):
    create.organization(name="Kept Ltd")

    with TestClient(create_app(), base_url="http://localhost") as second:
        names = [item["name"] for item in second.get("/api/organizations").json()["items"]]

    assert names == ["Kept Ltd"]


def total(client, path):
    return client.get(f"/api/{path}").json()["total"]


def test_a_new_database_gets_the_sample_data(database_url):
    with TestClient(create_app(), base_url="http://localhost") as app:
        assert total(app, "contacts") == 45


def test_an_emptied_database_stays_empty_on_restart(database_url):
    with TestClient(create_app(), base_url="http://localhost") as app:
        for contact in app.get("/api/contacts", params={"page_size": 100}).json()["items"]:
            app.delete(f"/api/contacts/{contact['id']}")

    with TestClient(create_app(), base_url="http://localhost") as app:
        assert total(app, "contacts") == 0
