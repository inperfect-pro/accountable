def test_create_read_update_and_delete(client, create):
    created = create.organization(
        name=" Northwind Ltd ", website="northwind.example", industry="Retail", notes="Met at a fair."
    )
    path = f"/api/organizations/{created['id']}"

    assert client.get(path).json() == created
    assert created["name"] == "Northwind Ltd"
    assert (created["contact_count"], created["open_deal_count"], created["open_value_cents"]) == (0, 0, 0)

    updated = client.patch(path, json={"industry": "Wholesale", "notes": ""}).json()
    assert (updated["name"], updated["industry"], updated["notes"]) == ("Northwind Ltd", "Wholesale", None)

    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404
    assert client.delete(path).status_code == 404


def test_a_name_is_required_when_creating_and_updating(client, create):
    required = {"errors": {"name": "This field is required."}}
    assert client.post("/api/organizations", json={}).json() == required

    created = create.organization()
    for name in ["", None]:
        response = client.patch(f"/api/organizations/{created['id']}", json={"name": name})
        assert (response.status_code, response.json()) == (422, required)


def test_counts_contacts_and_open_deals(client, create):
    organization = create.organization()
    create.contact(organization_id=organization["id"])
    create.deal(organization_id=organization["id"], value_cents=500_00)
    create.deal(organization_id=organization["id"], value_cents=900_00, stage="won")

    read = client.get(f"/api/organizations/{organization['id']}").json()

    assert (read["contact_count"], read["open_deal_count"], read["open_value_cents"]) == (1, 1, 500_00)
