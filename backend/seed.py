"""Empty the database and load the sample data: python -m backend.seed [--large]"""

import argparse

from sqlalchemy import Engine, delete, func, make_url, select

from backend import config, db
from backend.crm import large_data as crm_large_data
from backend.crm import sample_data as crm_sample_data


def reset(engine: Engine, large: bool = False) -> dict[str, int]:
    """Replace everything with the sample data, and return the number of rows in each table."""
    db.create_tables(engine)
    with engine.begin() as connection:
        for table in reversed(db.metadata.sorted_tables):
            connection.execute(delete(table))
        # One line for each module.
        (crm_large_data if large else crm_sample_data).load(connection)
        return {
            table.name: connection.execute(select(func.count()).select_from(table)).scalar_one()
            for table in db.metadata.sorted_tables
        }


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m backend.seed", description=__doc__)
    parser.add_argument("--large", action="store_true", help="load several thousand records")
    large = parser.parse_args(argv).large

    url = config.database_url()
    engine = db.make_engine(url)
    counts = reset(engine, large=large)
    engine.dispose()

    print("Loaded " + ", ".join(f"{number} {name}" for name, number in counts.items()))
    print(f"Database: {make_url(url).render_as_string(hide_password=True)}")


if __name__ == "__main__":
    main()
