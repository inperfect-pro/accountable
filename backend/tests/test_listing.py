import pytest


def found(client, path, **params):
    response = client.get(f"/api/{path}", params=params)
    assert response.status_code == 200, response.text
    return [item["name"] for item in response.json()["items"]]


@pytest.mark.parametrize("term", ["ACME", "robot", "acme.example"])
def test_organizations_are_searched_by_name_industry_and_website(client, create, term):
    create.organization(name="Acme", industry="Robotics", website="acme.example")
    create.organization(name="Other", industry="Farming", website="other.example")

    assert found(client, "organizations", q=term) == ["Acme"]


@pytest.mark.parametrize("term", ["priya", "raman@", "555-01", "buyer", "HARBOR"])
def test_contacts_are_searched_by_name_email_phone_job_title_and_organization(client, create, term):
    harbor = create.organization(name="Harbor Logistics")
    create.contact(
        name="Priya Raman",
        email="raman@harbor.example",
        phone="555-0142",
        job_title="Head buyer",
        organization_id=harbor["id"],
    )
    create.contact(name="Sam Okafor")

    assert found(client, "contacts", q=term) == ["Priya Raman"]


@pytest.mark.parametrize("term", ["rollout", "fleetwise", "marcus"])
def test_deals_are_searched_by_name_organization_and_contact(client, create, term):
    organization = create.organization(name="Fleetwise")
    contact = create.contact(name="Marcus Bell")
    create.deal(name="Tracking rollout", organization_id=organization["id"], contact_id=contact["id"])
    create.deal(name="Other")

    assert found(client, "deals", q=term) == ["Tracking rollout"]


def test_percent_and_underscore_are_searched_for_as_typed(client, create):
    create.organization(name="100% Cotton")
    create.organization(name="1000 Cotton")
    create.organization(name="a_b")
    create.organization(name="axb")

    assert found(client, "organizations", q="100%") == ["100% Cotton"]
    assert found(client, "organizations", q="a_b") == ["a_b"]


def assert_sorts(client, path, columns, expected):
    for column in columns:
        assert found(client, path, sort=column, order="asc") == expected, column
        assert found(client, path, sort=column, order="desc") == expected[::-1], column


def test_every_organization_column_sorts_both_ways(client, create):
    # Row n is the nth smallest in every column.
    for number, name in enumerate(["alpha", "Bravo", "charlie"]):
        organization = create.organization(name=name, industry=f"i{number}", website=f"w{number}")
        for _ in range(number):
            create.contact(organization_id=organization["id"])
            create.deal(organization_id=organization["id"], value_cents=100)

    columns = ["name", "industry", "website", "contact_count", "open_deal_count", "open_value_cents"]
    assert_sorts(client, "organizations", columns, ["alpha", "Bravo", "charlie"])


def test_every_contact_column_sorts_both_ways(client, create):
    organizations = [create.organization(name=name) for name in ["a org", "B org", "c org"]]
    for number, (name, status) in enumerate([("ann", "lead"), ("Ben", "qualified"), ("cy", "customer")]):
        create.contact(
            name=name,
            status=status,
            organization_id=organizations[number]["id"],
            job_title=f"t{number}",
            email=f"e{number}@x.example",
            phone=f"p{number}",
        )

    columns = ["name", "organization_name", "job_title", "email", "phone", "status"]
    assert_sorts(client, "contacts", columns, ["ann", "Ben", "cy"])


def test_every_deal_column_sorts_both_ways(client, create):
    for number, (name, stage) in enumerate([("one", "new"), ("Two", "proposal"), ("zed", "won")]):
        organization = create.organization(name=f"o{number}")
        contact = create.contact(name=f"c{number}")
        create.deal(
            name=name,
            stage=stage,
            organization_id=organization["id"],
            contact_id=contact["id"],
            value_cents=(number + 1) * 1000,
            probability=(number + 1) * 10,
            close_date=f"2026-0{number + 7}-01",
        )

    columns = [
        "name",
        "organization_name",
        "contact_name",
        "stage",
        "value_cents",
        "probability",
        "expected_cents",
        "close_date",
    ]
    assert_sorts(client, "deals", columns, ["one", "Two", "zed"])


@pytest.mark.parametrize("path", ["organizations", "contacts", "deals"])
def test_an_unknown_sort_column_is_refused(client, path):
    response = client.get(f"/api/{path}", params={"sort": "secret"})

    assert response.status_code == 422
    assert "sort" in response.json()["errors"]


@pytest.mark.parametrize("path, maker", [("organizations", "organization"), ("contacts", "contact"), ("deals", "deal")])
def test_25_rows_a_page_with_the_total(client, create, path, maker):
    for _ in range(27):
        getattr(create, maker)()

    first = client.get(f"/api/{path}").json()
    second = client.get(f"/api/{path}", params={"page": 2}).json()
    past = client.get(f"/api/{path}", params={"page": 3}).json()

    assert (len(first["items"]), first["total"], first["page"], first["page_size"]) == (25, 27, 1, 25)
    assert (len(second["items"]), second["total"]) == (2, 27)
    assert (past["items"], past["total"]) == ([], 27)


def test_page_size_is_at_most_100(client):
    assert client.get("/api/deals", params={"page_size": 101}).status_code == 422
