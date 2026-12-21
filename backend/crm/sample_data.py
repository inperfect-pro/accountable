"""The everyday sample data. Dates are days before or after today, so it always looks current."""

from datetime import UTC, datetime, time, timedelta

from sqlalchemy import Connection

from backend import clock
from backend.crm import activities, contacts, deals, organizations, schemas
from backend.crm.schemas import ActivityType, ContactStatus, Stage

# name, industry, website, notes
ORGANIZATIONS = [
    ("Harbor Logistics", "Logistics", "harborlogistics.example", "Three warehouses on the east side of the port."),
    ("Pinecrest Health", "Healthcare", "pinecresthealth.example", "Regional clinic group."),
    ("Summit Outdoor", "Retail", "summitoutdoor.example", "Outdoor gear with eight stores."),
    ("Juniper Schools", "Education", "juniperschools.example", "Private school network."),
    ("Brightline Studio", "Design", "brightlinestudio.example", None),
    ("Meridian Legal", "Legal", "meridianlegal.example", "Prefers email over calls."),
    ("Vantage Realty", "Real estate", "vantagerealty.example", None),
    ("Northfield Analytics", "Software", "northfield.example", "Renewal is due at the start of next year."),
    ("Redwood Clinics", "Healthcare", "redwoodclinics.example", None),
    ("Orchard Grocers", "Food", "orchardgrocers.example", "Family business, fifteen shops."),
    ("Atlas Dental Group", "Healthcare", "atlasdental.example", "Opening a fourth site."),
    ("Lumen Energy", "Energy", "lumenenergy.example", None),
    ("Cobalt Retail", "Retail", "cobaltretail.example", None),
    ("Granite Works", "Manufacturing", "graniteworks.example", "Safety training is a board priority."),
    ("Fleetwise", "Transportation", "fleetwise.example", "Runs about 400 vehicles."),
    ("Keystone Insurance", "Insurance", "keystoneins.example", None),
    ("Kestrel Foods", "Food", "kestrelfoods.example", None),
]

# name, organization, job title, status
CONTACTS: list[tuple[str, str, str, ContactStatus]] = [
    ("Priya Raman", "Harbor Logistics", "Operations director", "customer"),
    ("Owen Castillo", "Harbor Logistics", "Warehouse manager", "qualified"),
    ("Sam Okafor", "Pinecrest Health", "Practice manager", "lead"),
    ("Hannah Weiss", "Pinecrest Health", "IT lead", "lead"),
    ("Diego Ramos", "Summit Outdoor", "Marketing manager", "customer"),
    ("Claire Dubois", "Summit Outdoor", "Store operations", "lead"),
    ("Tariq Aziz", "Juniper Schools", "Bursar", "customer"),
    ("Megan Holt", "Juniper Schools", "Head of admissions", "lead"),
    ("Lena Ortiz", "Brightline Studio", "Studio director", "qualified"),
    ("Felix Nguyen", "Brightline Studio", "Producer", "lead"),
    ("Grace Lindqvist", "Meridian Legal", "Managing partner", "customer"),
    ("Arjun Mehta", "Meridian Legal", "Office manager", "qualified"),
    ("Nadia Petrova", "Meridian Legal", "Paralegal lead", "lead"),
    ("Victor Hale", "Vantage Realty", "Broker", "customer"),
    ("Isabel Moreno", "Vantage Realty", "Property manager", "qualified"),
    ("Jonah Price", "Northfield Analytics", "Chief technology officer", "customer"),
    ("Amara Diallo", "Northfield Analytics", "Data lead", "lead"),
    ("Ruth Kaplan", "Redwood Clinics", "Medical director", "qualified"),
    ("Kenji Sato", "Redwood Clinics", "Network administrator", "customer"),
    ("Paula Schmidt", "Orchard Grocers", "Owner", "customer"),
    ("Luis Ferreira", "Orchard Grocers", "Buyer", "lead"),
    ("Nora Quinn", "Atlas Dental Group", "Chief operating officer", "customer"),
    ("Ben Adler", "Atlas Dental Group", "Office manager", "qualified"),
    ("Yusuf Demir", "Lumen Energy", "Field operations lead", "qualified"),
    ("Chloe Bennett", "Lumen Energy", "Procurement manager", "customer"),
    ("Anton Novak", "Lumen Energy", "Engineer", "lead"),
    ("Rosa Jimenez", "Cobalt Retail", "Retail director", "qualified"),
    ("Daniel Brooks", "Cobalt Retail", "Finance manager", "lead"),
    ("Ingrid Larsen", "Granite Works", "Plant manager", "qualified"),
    ("Malik Johnson", "Granite Works", "Safety officer", "lead"),
    ("Elena Rossi", "Fleetwise", "Head of fleet", "qualified"),
    ("Peter Walsh", "Fleetwise", "Finance director", "customer"),
    ("Sofia Marin", "Fleetwise", "Dispatcher", "lead"),
    ("Hugo Bernard", "Keystone Insurance", "Claims director", "qualified"),
    ("Leila Haddad", "Keystone Insurance", "Product owner", "customer"),
    ("Marcus Bell", "Kestrel Foods", "Supply chain manager", "lead"),
    ("Tessa Grant", "Kestrel Foods", "Quality lead", "lead"),
    ("Noah Fischer", "Northfield Analytics", "Sales operations", "lead"),
    ("Imani Carter", "Cobalt Retail", "Merchandiser", "lead"),
    ("Oscar Vidal", "Vantage Realty", "Agent", "lead"),
    ("Wei Chen", "Redwood Clinics", "Scheduler", "lead"),
    ("Freya Olsen", "Orchard Grocers", "Store manager", "customer"),
    ("Caleb Stone", "Atlas Dental Group", "Hygienist lead", "lead"),
    ("Mina Park", "Summit Outdoor", "Buyer", "qualified"),
    ("Jasper Reed", "Granite Works", "Purchasing", "lead"),
]

# name, organization, main contact, dollars, stages as (stage, days ago), close date in days from today.
# The first stage is the one the deal was created in. A closed deal closed on the day of its last move.
# Listed in the order the cards appear in their columns, top first.
DEALS: list[tuple[str, str, str, int, list[tuple[Stage, int]], int | None]] = [
    ("Route analytics add-on", "Harbor Logistics", "Priya Raman", 31_200, [("new", 6)], 90),
    ("Patient intake kiosks", "Pinecrest Health", "Sam Okafor", 28_000, [("new", 9)], 54),
    ("Loyalty program", "Summit Outdoor", "Diego Ramos", 14_500, [("new", 12)], 73),
    ("Staff scheduling", "Juniper Schools", "Megan Holt", 12_500, [("new", 16)], 68),
    ("Asset library", "Brightline Studio", "Felix Nguyen", 9_800, [("new", 21)], 40),
    ("Client portal, phase 2", "Meridian Legal", "Grace Lindqvist", 46_000, [("new", 30), ("qualified", 12)], 33),
    ("CRM migration", "Vantage Realty", "Isabel Moreno", 41_000, [("new", 41), ("qualified", 20)], 39),
    ("Renewal 2027", "Northfield Analytics", "Jonah Price", 38_500, [("new", 52), ("qualified", 27)], -5),
    ("Telehealth pilot", "Redwood Clinics", "Ruth Kaplan", 25_000, [("new", 35), ("qualified", 9)], 80),
    ("Shelf labels", "Orchard Grocers", "Paula Schmidt", 22_000, [("new", 25), ("qualified", 14)], 47),
    (
        "Expansion to 4 sites",
        "Atlas Dental Group",
        "Nora Quinn",
        72_000,
        [("new", 70), ("qualified", 44), ("proposal", 18)],
        26,
    ),
    ("Field service app", "Lumen Energy", "Yusuf Demir", 58_500, [("qualified", 40), ("proposal", 4)], 60),
    ("POS upgrade", "Cobalt Retail", "Rosa Jimenez", 58_000, [("new", 55), ("proposal", 22)], 11),
    ("Safety training platform", "Granite Works", "Ingrid Larsen", 49_500, [("qualified", 63), ("proposal", 31)], -10),
    (
        "Fleet tracking rollout",
        "Fleetwise",
        "Elena Rossi",
        84_000,
        [("qualified", 66), ("proposal", 30), ("negotiation", 1)],
        19,
    ),
    (
        "Claims dashboard",
        "Keystone Insurance",
        "Hugo Bernard",
        73_000,
        [("new", 90), ("proposal", 48), ("negotiation", 15)],
        31,
    ),
    ("Warehouse renewal", "Harbor Logistics", "Priya Raman", 62_500, [("proposal", 75), ("negotiation", 24)], -2),
    (
        "Studio management suite",
        "Brightline Studio",
        "Lena Ortiz",
        45_000,
        [("new", 84), ("qualified", 60), ("negotiation", 29)],
        -1,
    ),
    (
        "Document portal",
        "Meridian Legal",
        "Grace Lindqvist",
        41_200,
        [("qualified", 62), ("negotiation", 20), ("won", 0)],
        None,
    ),
    ("Inventory sync", "Orchard Grocers", "Paula Schmidt", 27_200, [("proposal", 50), ("won", 16)], None),
    (
        "Listing site rebuild",
        "Vantage Realty",
        "Victor Hale",
        54_200,
        [("qualified", 70), ("proposal", 48), ("won", 26)],
        None,
    ),
    ("Network refresh", "Redwood Clinics", "Kenji Sato", 36_800, [("new", 100), ("proposal", 70), ("won", 45)], None),
    ("Route planning pilot", "Fleetwise", "Peter Walsh", 18_500, [("qualified", 110), ("won", 70)], None),
    (
        "Billing migration",
        "Keystone Insurance",
        "Leila Haddad",
        96_000,
        [("new", 170), ("qualified", 150), ("negotiation", 115), ("won", 95)],
        None,
    ),
    ("Front desk tablets", "Atlas Dental Group", "Nora Quinn", 12_400, [("proposal", 160), ("won", 130)], None),
    (
        "Energy audit portal",
        "Lumen Energy",
        "Chloe Bennett",
        77_500,
        [("new", 230), ("proposal", 195), ("won", 165)],
        None,
    ),
    ("Menu management", "Kestrel Foods", "Tessa Grant", 22_800, [("qualified", 240), ("won", 200)], None),
    ("Member app", "Summit Outdoor", "Diego Ramos", 44_600, [("new", 275), ("negotiation", 245), ("won", 225)], None),
    (
        "Records digitization",
        "Northfield Analytics",
        "Jonah Price",
        63_000,
        [("qualified", 320), ("proposal", 290), ("won", 260)],
        None,
    ),
    (
        "Press line monitoring",
        "Granite Works",
        "Ingrid Larsen",
        119_000,
        [("new", 360), ("proposal", 320), ("negotiation", 305), ("won", 290)],
        None,
    ),
    ("Store signage", "Cobalt Retail", "Rosa Jimenez", 8_400, [("new", 372), ("won", 320)], None),
    ("Enrollment site", "Juniper Schools", "Tariq Aziz", 31_500, [("proposal", 400), ("won", 345)], None),
    (
        "Warehouse scanners",
        "Kestrel Foods",
        "Marcus Bell",
        23_500,
        [("qualified", 58), ("negotiation", 28), ("lost", 3)],
        None,
    ),
    ("Parent app", "Juniper Schools", "Megan Holt", 14_500, [("new", 66), ("proposal", 40), ("lost", 22)], None),
    (
        "Tenant portal",
        "Vantage Realty",
        "Isabel Moreno",
        39_000,
        [("qualified", 105), ("proposal", 80), ("lost", 50)],
        None,
    ),
    ("Dock booking tool", "Harbor Logistics", "Owen Castillo", 17_800, [("new", 150), ("lost", 110)], None),
    (
        "Chairside charting",
        "Atlas Dental Group",
        "Ben Adler",
        52_000,
        [("new", 240), ("qualified", 215), ("proposal", 200), ("lost", 170)],
        None,
    ),
    (
        "Grid forecasting",
        "Lumen Energy",
        "Anton Novak",
        88_000,
        [("proposal", 290), ("negotiation", 260), ("lost", 230)],
        None,
    ),
    ("Loyalty cards", "Cobalt Retail", "Daniel Brooks", 6_200, [("qualified", 310), ("lost", 280)], None),
    ("Intake forms", "Pinecrest Health", "Hannah Weiss", 2_400, [("new", 380), ("lost", 330)], None),
]

# type, contact or deal name, days ago, time, description, follow-up in days from today, done
ACTIVITIES: list[tuple[ActivityType, str, int, str, str, int | None, bool]] = [
    # Follow-ups still to do: 4 overdue, 1 due today, 5 in the next 7 days
    ("call", "Priya Raman", 8, "11:10", "Call back about renewal terms", -4, False),
    ("email", "Marcus Bell", 7, "09:40", "Email the pricing sheet", -3, False),
    ("note", "Fleet tracking rollout", 6, "15:05", "Send the revised proposal", -2, False),
    ("note", "Expansion to 4 sites", 5, "10:20", "Check budget approval", -1, False),
    ("email", "Lena Ortiz", 1, "16:30", "Confirm the demo time", 0, False),
    ("note", "Renewal 2027", 4, "14:15", "Follow up on the security questionnaire", 1, False),
    ("call", "Sam Okafor", 3, "10:00", "Introductory call", 2, False),
    ("note", "POS upgrade", 2, "13:45", "Send the contract draft", 3, False),
    ("email", "Grace Lindqvist", 2, "09:05", "Share two customer references", 5, False),
    ("call", "Claims dashboard", 1, "11:00", "Agree the rollout dates", 6, False),
    # Follow-ups already done
    ("call", "Field service app", 12, "10:30", "Book the site visit", -9, True),
    ("email", "Nora Quinn", 20, "14:00", "Send the floor plan questions", -15, True),
    ("note", "Warehouse renewal", 16, "09:30", "Prepare the two-year price", -12, True),
    ("call", "Jonah Price", 30, "16:00", "Confirm the technical contact", -26, True),
    # Recent
    ("call", "Priya Raman", 0, "09:15", "Wants two-year pricing on the warehouse renewal.", None, False),
    ("note", "Expansion to 4 sites", 2, "11:20", "Budget sign-off expected next week.", None, False),
    ("call", "Sam Okafor", 3, "10:05", "Intro call booked for Tuesday.", None, False),
    ("email", "Lena Ortiz", 1, "16:25", "Sent the demo agenda.", None, False),
    ("note", "Document portal", 0, "08:50", "Signed contract received.", None, False),
    ("email", "Fleet tracking rollout", 1, "10:10", "Sent the updated order form to finance.", None, False),
    ("call", "Claims dashboard", 5, "15:30", "Walked through the reporting screens.", None, False),
    ("note", "Field service app", 4, "13:30", "Offline mode matters most to the field teams.", None, False),
    ("email", "Safety training platform", 6, "09:00", "Proposed a pilot on one line.", None, False),
    ("call", "Studio management suite", 7, "12:00", "Legal is reviewing the data terms.", None, False),
    ("note", "Client portal, phase 2", 8, "17:00", "Partners want client document sharing first.", None, False),
    ("email", "Route analytics add-on", 5, "08:45", "Sent the product overview.", None, False),
    ("call", "Telehealth pilot", 9, "14:30", "Pilot would cover two clinics.", None, False),
    ("note", "Shelf labels", 10, "10:45", "Trial labels arrived at the flagship shop.", None, False),
    ("email", "CRM migration", 11, "11:35", "Asked for a sample export of current records.", None, False),
    ("call", "Patient intake kiosks", 8, "09:50", "Wants a quote for six kiosks.", None, False),
    # Earlier
    ("call", "Route analytics add-on", 6, "10:00", "Interest came out of the warehouse review.", None, False),
    ("note", "Loyalty program", 11, "15:10", "Current program runs on paper cards.", None, False),
    ("email", "Staff scheduling", 14, "09:25", "Sent scheduling examples from another school.", None, False),
    ("call", "Asset library", 18, "16:20", "Files are spread over three shared drives.", None, False),
    ("note", "Client portal, phase 2", 26, "10:00", "Phase 1 users are happy with the portal.", None, False),
    ("email", "CRM migration", 33, "13:00", "Sent the migration checklist.", None, False),
    ("call", "Renewal 2027", 40, "11:40", "They want a price held for two years.", None, False),
    ("note", "Telehealth pilot", 28, "14:50", "Compliance review needed before the pilot.", None, False),
    ("email", "Expansion to 4 sites", 46, "09:10", "Sent the site survey form.", None, False),
    ("call", "Safety training platform", 38, "15:45", "Training must work on shared tablets.", None, False),
    ("note", "POS upgrade", 35, "10:35", "Twelve registers across four stores.", None, False),
    ("email", "Fleet tracking rollout", 37, "08:55", "Sent the hardware options.", None, False),
    ("call", "Claims dashboard", 56, "13:20", "Claims team needs weekly exports.", None, False),
    ("note", "Warehouse renewal", 44, "16:10", "Renewal includes the new Dock 3 scanners.", None, False),
    ("email", "Studio management suite", 52, "11:15", "Shared the feature comparison.", None, False),
    ("call", "Listing site rebuild", 40, "09:35", "Agreed the launch plan.", None, False),
    ("note", "Inventory sync", 24, "12:40", "Stock counts must update every hour.", None, False),
    ("email", "Network refresh", 60, "10:15", "Sent the final network diagram.", None, False),
    ("call", "Route planning pilot", 80, "14:05", "Pilot covers the northern depot.", None, False),
    ("note", "Billing migration", 120, "11:55", "Finance signed off the data mapping.", None, False),
    ("email", "Parent app", 30, "15:00", "Sent the revised quote.", None, False),
    ("call", "Warehouse scanners", 12, "10:50", "Comparing our quote with a hardware reseller.", None, False),
    ("note", "Tenant portal", 65, "13:15", "Budget moved to next year.", None, False),
    ("call", "Diego Ramos", 18, "09:20", "Asked about gift card support.", None, False),
    ("email", "Victor Hale", 24, "16:45", "Sent the onboarding schedule.", None, False),
    ("note", "Kenji Sato", 34, "11:05", "Prefers calls after 3 PM.", None, False),
    ("call", "Paula Schmidt", 13, "10:25", "Happy with the first month of inventory sync.", None, False),
    ("email", "Yusuf Demir", 22, "14:20", "Shared the mobile app mockups.", None, False),
    ("note", "Ingrid Larsen", 48, "09:45", "Met at the manufacturing trade show.", None, False),
    ("call", "Hugo Bernard", 62, "15:20", "Referred by Meridian Legal.", None, False),
    ("email", "Rosa Jimenez", 57, "12:10", "Sent the retail case study.", None, False),
    ("note", "Elena Rossi", 72, "10:05", "Plans to add 60 vehicles next year.", None, False),
    ("call", "Peter Walsh", 68, "16:35", "Invoice questions resolved.", None, False),
    ("email", "Marcus Bell", 63, "09:55", "Introduced our food industry work.", None, False),
    ("note", "Arjun Mehta", 90, "13:40", "Handles software purchasing day to day.", None, False),
    ("call", "Chloe Bennett", 140, "11:30", "Procurement needs three quotes.", None, False),
]


def _moment(days_ago: int, at: str) -> datetime:
    """A local time on a day in the past, never later than now."""
    local = datetime.combine(clock.today() - timedelta(days=days_ago), time.fromisoformat(at))
    return min(local.astimezone(UTC), clock.now())


def load(connection: Connection) -> None:
    today = clock.today()
    organization_ids = {}
    for name, industry, website, notes in ORGANIZATIONS:
        data = schemas.OrganizationCreate(name=name, industry=industry, website=website, notes=notes)
        organization_ids[name] = organizations.create_organization(connection, data)["id"]

    domains = {name: website for name, _, website, _ in ORGANIZATIONS}
    contact_ids = {}
    for number, (name, organization, job_title, status) in enumerate(CONTACTS):
        data = schemas.ContactCreate(
            name=name,
            email=f"{name.split()[0].lower()}@{domains[organization]}",
            phone=f"(555) 01{number:02}-{1000 + number * 137 % 9000}",
            job_title=job_title,
            organization_id=organization_ids[organization],
            status=status,
        )
        contact_ids[name] = contacts.create_contact(connection, data)["id"]

    deal_ids = {}
    # Each deal goes to the top of its column, so the last in the list is made first.
    for name, organization, contact, dollars, stages, close_in_days in reversed(DEALS):
        (first_stage, created_days_ago), *moves = stages
        closed_days_ago = stages[-1][1]
        data = schemas.DealCreate(
            name=name,
            organization_id=organization_ids[organization],
            contact_id=contact_ids[contact],
            stage=first_stage,
            value_cents=dollars * 100,
            close_date=today + timedelta(days=close_in_days if close_in_days is not None else -closed_days_ago),
        )
        deal_id = deals.create_deal(connection, data, at=_moment(created_days_ago, "09:30"))["id"]
        deal_ids[name] = deal_id
        for stage, days_ago in moves:
            if stage in deals.CLOSED_STAGES:
                change = schemas.DealUpdate(stage=stage, close_date=today - timedelta(days=days_ago))
            else:
                change = schemas.DealUpdate(stage=stage)
            at = _moment(days_ago, "10:42" if days_ago == 0 else "14:05")
            deals.update_deal(connection, deal_id, change, at=at)

    for kind, record, days_ago, at, description, follow_up_in_days, done in ACTIVITIES:
        link = {"deal_id": deal_ids[record]} if record in deal_ids else {"contact_id": contact_ids[record]}
        data = schemas.ActivityCreate(
            type=kind,
            description=description,
            happened_at=_moment(days_ago, at),
            follow_up_date=None if follow_up_in_days is None else today + timedelta(days=follow_up_in_days),
            done=done,
            **link,
        )
        activities.create_activity(connection, data)
