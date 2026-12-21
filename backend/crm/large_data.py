"""Several thousand records for trying out speed. The same on every run of the same day."""

from datetime import UTC, datetime, time, timedelta
from itertools import product
from random import Random

from sqlalchemy import Connection, insert

from backend import clock
from backend.crm.deals import OPEN_STAGES, POSITION_STEP, PROBABILITY
from backend.crm.tables import STAGES, activities, contacts, deals, organizations

ORGANIZATION_COUNT = 1_000
CONTACT_COUNT = 5_000
ACTIVITY_COUNT = 20_000
OPEN_PER_STAGE = 200
RECENTLY_CLOSED = 60
CLOSED_EARLIER = 1_140
FOLLOW_UPS = 300

PREFIXES = [
    "Amber",
    "Anchor",
    "Apex",
    "Aspen",
    "Beacon",
    "Birch",
    "Blue",
    "Bright",
    "Cedar",
    "Cinder",
    "Cobble",
    "Copper",
    "Crest",
    "Delta",
    "Ember",
    "Falcon",
    "Fern",
    "Flint",
    "Garnet",
    "Harbor",
    "Hazel",
    "Iron",
    "Ivory",
    "Juniper",
    "Keel",
    "Lantern",
    "Lark",
    "Maple",
    "Mesa",
    "North",
    "Oak",
    "Onyx",
    "Pine",
    "Quarry",
    "Raven",
    "Ridge",
    "River",
    "Sable",
    "Slate",
    "Stone",
]
SUFFIXES = [
    "Analytics",
    "Bakery",
    "Builders",
    "Capital",
    "Clinics",
    "Coffee",
    "Consulting",
    "Dental",
    "Design",
    "Energy",
    "Engineering",
    "Farms",
    "Foods",
    "Freight",
    "Furniture",
    "Gardens",
    "Health",
    "Interiors",
    "Labs",
    "Legal",
    "Logistics",
    "Media",
    "Motors",
    "Partners",
    "Pharmacy",
    "Print",
    "Realty",
    "Software",
    "Supply",
    "Travel",
]
FIRST_NAMES = [
    "Ada",
    "Alex",
    "Amir",
    "Ana",
    "Ben",
    "Bianca",
    "Carl",
    "Chen",
    "Clara",
    "Dana",
    "Dev",
    "Elena",
    "Eli",
    "Emma",
    "Farah",
    "Finn",
    "Gina",
    "Hana",
    "Hugo",
    "Ines",
    "Ivan",
    "Jade",
    "Jon",
    "Kai",
    "Kira",
    "Lars",
    "Leah",
    "Liam",
    "Lina",
    "Luca",
    "Maya",
    "Milo",
    "Nadia",
    "Nils",
    "Nina",
    "Omar",
    "Oscar",
    "Priya",
    "Quin",
    "Rafa",
    "Ravi",
    "Rosa",
    "Sam",
    "Sara",
    "Tom",
    "Uma",
    "Vera",
    "Wes",
    "Yara",
    "Zane",
]
LAST_NAMES = [
    "Abbott",
    "Alvarez",
    "Baker",
    "Banerjee",
    "Berg",
    "Brandt",
    "Costa",
    "Cruz",
    "Dahl",
    "Diaz",
    "Ellis",
    "Farrell",
    "Fischer",
    "Flores",
    "Garcia",
    "Gupta",
    "Hale",
    "Haas",
    "Ibrahim",
    "Ito",
    "Jensen",
    "Kapoor",
    "Keller",
    "Khan",
    "Kowalski",
    "Larsen",
    "Lee",
    "Lopez",
    "Marsh",
    "Meyer",
    "Mori",
    "Murphy",
    "Nair",
    "Novak",
    "Okafor",
    "Olsen",
    "Ortiz",
    "Park",
    "Patel",
    "Quist",
    "Reyes",
    "Rossi",
    "Sato",
    "Silva",
    "Stein",
    "Tanaka",
    "Vargas",
    "Weber",
    "Young",
    "Zhou",
]
INDUSTRIES = [
    "Education",
    "Energy",
    "Food",
    "Healthcare",
    "Insurance",
    "Legal",
    "Logistics",
    "Manufacturing",
    "Retail",
    "Software",
]
JOB_TITLES = [
    "Owner",
    "Office manager",
    "Operations director",
    "Finance manager",
    "Buyer",
    "IT lead",
    "Project manager",
    "Head of sales",
]
PRODUCTS = [
    "Portal",
    "Rollout",
    "Renewal",
    "Upgrade",
    "Migration",
    "Pilot",
    "Dashboard",
    "Mobile app",
    "Support plan",
    "Training",
]
NOTES = [
    "Sent the product overview.",
    "Walked through pricing.",
    "Agreed next steps.",
    "Asked for a reference.",
    "Reviewed the timeline.",
    "Shared the proposal.",
    "Questions about data security.",
    "Budget is confirmed.",
]


def _insert(connection: Connection, table, rows: list[dict]) -> list[int]:
    query = insert(table).returning(table.c.id, sort_by_parameter_order=True)
    return list(connection.scalars(query, rows))


def load(connection: Connection) -> None:
    random = Random(42)
    today = clock.today()

    def moment(days_ago: int) -> datetime:
        local = datetime.combine(today - timedelta(days=days_ago), time(random.randint(8, 17), random.randint(0, 59)))
        return min(local.astimezone(UTC), clock.now())

    def stamped(days_ago: int) -> dict:
        at = moment(days_ago)
        return {"created_at": at, "updated_at": at}

    names = random.sample([f"{first} {last}" for first, last in product(PREFIXES, SUFFIXES)], ORGANIZATION_COUNT)
    organization_ids = _insert(
        connection,
        organizations,
        [
            {
                "name": name,
                "industry": random.choice(INDUSTRIES),
                "website": f"{name.replace(' ', '').lower()}.example",
                "notes": None,
                **stamped(random.randint(1, 700)),
            }
            for name in names
        ],
    )

    people = []
    people_organizations: list[int] = []
    for number in range(CONTACT_COUNT):
        first, last = random.choice(FIRST_NAMES), random.choice(LAST_NAMES)
        # Drawn in this order so the seeded data stays the same.
        phone = f"(555) {random.randint(100, 999)}-{random.randint(1000, 9999)}"
        job_title = random.choice(JOB_TITLES)
        organization_id = random.choice(organization_ids)
        people_organizations.append(organization_id)
        people.append(
            {
                "name": f"{first} {last}",
                "email": f"{first}.{last}{number}@example.com".lower(),
                "phone": phone,
                "job_title": job_title,
                "organization_id": organization_id,
                "status": random.choices(["lead", "qualified", "customer"], weights=[45, 25, 30])[0],
                **stamped(random.randint(1, 700)),
            }
        )
    contact_ids = _insert(connection, contacts, people)
    contacts_of: dict[int, list[int]] = {}
    for contact_id, organization_id in zip(contact_ids, people_organizations):
        contacts_of.setdefault(organization_id, []).append(contact_id)

    # Each entry is a stage and how many days ago the deal closed (None while open).
    plan = [(stage, None) for stage in OPEN_STAGES for _ in range(OPEN_PER_STAGE)]
    plan += [(random.choice(["won", "won", "lost"]), random.randint(0, 29)) for _ in range(RECENTLY_CLOSED)]
    plan += [(random.choice(["won", "won", "lost"]), random.randint(31, 730)) for _ in range(CLOSED_EARLIER)]

    positions = dict.fromkeys(STAGES, 0)
    sales = []
    histories = []
    for stage, closed_days_ago in plan:
        organization_id = random.choice(organization_ids)
        ages = closed_days_ago or 0
        created_days_ago = ages + random.randint(10, 200)
        probability = PROBABILITY[stage]
        close_date = (
            today + timedelta(days=random.randint(-20, 180))
            if closed_days_ago is None
            else today - timedelta(days=closed_days_ago)
        )
        sales.append(
            {
                "name": f"{random.choice(PRODUCTS)} {len(sales) + 1}",
                "organization_id": organization_id,
                "contact_id": random.choice(contacts_of.get(organization_id) or contact_ids),
                "stage": stage,
                "value_cents": random.randrange(2_000, 120_000, 100) * 100,
                "probability": probability,
                "close_date": close_date,
                "position": positions[stage],
                **stamped(created_days_ago),
            }
        )
        positions[stage] += POSITION_STEP

        # The stages it passed through on the way, oldest first.
        if stage in OPEN_STAGES:
            passed = list(OPEN_STAGES[: OPEN_STAGES.index(stage) + 1])
        else:
            passed = list(OPEN_STAGES[: random.randint(1, 4 if stage == "won" else 3)]) + [stage]
        days = sorted((random.randint(ages, created_days_ago) for _ in passed[1:]), reverse=True)
        if stage not in OPEN_STAGES:
            days[-1] = ages
        histories.append(list(zip(passed, passed[1:], days)))
    deal_ids = _insert(connection, deals, sales)

    entries = []
    for deal_id, history in zip(deal_ids, histories):
        for from_stage, to_stage, days_ago in history:
            entries.append(
                {
                    "type": "stage_change",
                    "contact_id": None,
                    "deal_id": deal_id,
                    "description": f"Moved from {from_stage.capitalize()} to {to_stage.capitalize()}",
                    "follow_up_date": None,
                    "done": False,
                    "from_stage": from_stage,
                    "to_stage": to_stage,
                    "happened_at": (at := moment(days_ago)),
                    "created_at": at,
                    "updated_at": at,
                }
            )

    for number in range(ACTIVITY_COUNT - len(entries)):
        on_contact = random.random() < 0.6
        follow_up = today + timedelta(days=random.randint(-10, 45)) if number < FOLLOW_UPS else None
        at = moment(random.randint(0, 700))
        entries.append(
            {
                "type": random.choice(["note", "call", "email"]),
                "contact_id": random.choice(contact_ids) if on_contact else None,
                "deal_id": None if on_contact else random.choice(deal_ids),
                "description": random.choice(NOTES),
                "follow_up_date": follow_up,
                "done": False,
                "from_stage": None,
                "to_stage": None,
                "happened_at": at,
                "created_at": at,
                "updated_at": at,
            }
        )
    connection.execute(insert(activities), entries)
