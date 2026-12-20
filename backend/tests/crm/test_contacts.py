import pytest


def test_create_read_update_and_delete(client, create):
    organization = create.organization(name="Cobalt Retail")
    created = create.contact(name="Lena Ortiz", email="lena@cobalt.example", organization_id=organization["id"])
    path = f"/api/contacts/{created['id']}"

    assert client.get(path).json() == created
    assert (created["status"], created["organization_name"]) == ("lead", "Cobalt Retail")

    updated = client.patch(path, json={"status": "customer", "organization_id": None}).json()
    assert (updated["status"], updated["organization_id"], updated["organization_name"]) == ("customer", None, None)
    assert updated["email"] == "lena@cobalt.example"

    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404


@pytest.mark.parametrize("email", ["lena", "lena@cobalt", "lena @cobalt.example", "@cobalt.example"])
def test_an_email_must_look_like_an_email(client, email):
    response = client.post("/api/contacts", json={"name": "Lena", "email": email})

    assert response.json() == {"errors": {"email": "Enter an email address like name@company.com."}}


def test_email_is_optional(create):
    assert create.contact(email="")["email"] is None


def test_missing_and_unknown_values_return_field_messages(client):
    response = client.post("/api/contacts", json={"status": "friend", "organization_id": 999})

    assert response.status_code == 422
    assert response.json()["errors"] == {"name": "This field is required.", "status": "Choose one of the options."}

    response = client.post("/api/contacts", json={"name": "Lena", "organization_id": 999})
    assert response.json() == {"errors": {"organization_id": "That organization no longer exists."}}


def test_filter_by_status_and_organization(client, create):
    organization = create.organization()
    create.contact(name="A", status="lead")
    create.contact(name="B", status="customer", organization_id=organization["id"])
    create.contact(name="C", status="customer")

    def names(**params):
        return [item["name"] for item in client.get("/api/contacts", params=params).json()["items"]]

    assert names(status="customer") == ["B", "C"]
    assert names(organization_id=organization["id"]) == ["B"]
    assert names(status="lead", organization_id=organization["id"]) == []
