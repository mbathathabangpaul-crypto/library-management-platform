import sqlite3
from pathlib import Path
from datetime import datetime, timezone


PROJECT_ROOT = Path(__file__).resolve().parents[1]

WAREHOUSE_DATABASE = (
    PROJECT_ROOT / "data" / "warehouse" / "library_warehouse.db"
)

TRANSFORM_SQL = PROJECT_ROOT / "database" / "transform.sql"

OUTPUT_TABLES = [
    "dim_books",
    "dim_members",
    "fact_loans",
    "mart_book_inventory",
    "mart_loan_summary",
]


def transform_data():
    print("=" * 55)
    print("LIBRARY ELT - DATA TRANSFORMATION")
    print("=" * 55)

    if not WAREHOUSE_DATABASE.exists():
        raise FileNotFoundError(
            f"Warehouse database not found: {WAREHOUSE_DATABASE}"
        )

    if not TRANSFORM_SQL.exists():
        raise FileNotFoundError(
            f"Transformation SQL file not found: {TRANSFORM_SQL}"
        )

    connection = sqlite3.connect(WAREHOUSE_DATABASE)
    connection.execute("PRAGMA foreign_keys = ON")

    try:
        batch = connection.execute("""
            SELECT
                batch_id,
                books_count,
                members_count,
                loans_count
            FROM load_batches
            ORDER BY loaded_at DESC
            LIMIT 1
        """).fetchone()

        if not batch:
            raise ValueError("No successfully loaded batch found.")

        batch_id = batch[0]

        expected_counts = {
            "books": batch[1],
            "members": batch[2],
            "loans": batch[3],
        }

        print(f"\nProcessing batch: {batch_id}")
        print(f"Expected source counts: {expected_counts}")

        transformed_at = datetime.now(
            timezone.utc
        ).isoformat()

        with open(TRANSFORM_SQL, "r", encoding="utf-8-sig") as file:
            sql_script = file.read()

        statements = [
            statement.strip()
            for statement in sql_script.split(";")
            if statement.strip()
        ]

        parameters = {
            "batch_id": batch_id,
            "transformed_at": transformed_at,
        }

        with connection:
            # Remove previous output for this batch.
            # Child tables must be deleted before parent tables.
            connection.execute(
                "DELETE FROM mart_book_inventory WHERE batch_id = ?",
                (batch_id,)
            )

            connection.execute(
                "DELETE FROM mart_loan_summary WHERE batch_id = ?",
                (batch_id,)
            )

            connection.execute(
                "DELETE FROM fact_loans WHERE batch_id = ?",
                (batch_id,)
            )

            connection.execute(
                "DELETE FROM dim_members WHERE batch_id = ?",
                (batch_id,)
            )

            connection.execute(
                "DELETE FROM dim_books WHERE batch_id = ?",
                (batch_id,)
            )

            # Execute table creation, indexes and transformations.
            for statement in statements:
                connection.execute(statement, parameters)

            actual_counts = {
                "books": connection.execute(
                    "SELECT COUNT(*) FROM dim_books WHERE batch_id = ?",
                    (batch_id,)
                ).fetchone()[0],

                "members": connection.execute(
                    "SELECT COUNT(*) FROM dim_members WHERE batch_id = ?",
                    (batch_id,)
                ).fetchone()[0],

                "loans": connection.execute(
                    "SELECT COUNT(*) FROM fact_loans WHERE batch_id = ?",
                    (batch_id,)
                ).fetchone()[0],
            }

            if actual_counts != expected_counts:
                raise ValueError(
                    "Transformation record counts do not match "
                    "the source batch. "
                    f"Expected: {expected_counts}; "
                    f"Actual: {actual_counts}"
                )

            inventory_count = connection.execute("""
                SELECT COUNT(*)
                FROM mart_book_inventory
                WHERE batch_id = ?
            """, (batch_id,)).fetchone()[0]

            summary_total = connection.execute("""
                SELECT COALESCE(SUM(loan_count), 0)
                FROM mart_loan_summary
                WHERE batch_id = ?
            """, (batch_id,)).fetchone()[0]

            if inventory_count != expected_counts["books"]:
                raise ValueError(
                    "Inventory mart record count mismatch. "
                    f"Expected {expected_counts['books']}; "
                    f"got {inventory_count}."
                )

            if summary_total != expected_counts["loans"]:
                raise ValueError(
                    "Loan summary record count mismatch. "
                    f"Expected {expected_counts['loans']}; "
                    f"got {summary_total}."
                )

            negative_inventory = connection.execute("""
                SELECT COUNT(*)
                FROM mart_book_inventory
                WHERE batch_id = ?
                  AND available_copies < 0
            """, (batch_id,)).fetchone()[0]

            if negative_inventory:
                raise ValueError(
                    "Inventory validation failed: "
                    "one or more books have negative available copies."
                )

        print("\nTransformation completed successfully.")

        print("\nDIMENSIONS, FACTS AND MARTS:")

        for table in OUTPUT_TABLES:
            count = connection.execute(
                f"SELECT COUNT(*) FROM {table} WHERE batch_id = ?",
                (batch_id,)
            ).fetchone()[0]

            print(f"{table}: {count} records")

        print("\nLOAN STATUS SUMMARY:")

        statuses = connection.execute("""
            SELECT loan_status, COUNT(*)
            FROM fact_loans
            WHERE batch_id = ?
            GROUP BY loan_status
            ORDER BY loan_status
        """, (batch_id,)).fetchall()

        for status, count in statuses:
            print(f"{status}: {count}")

        print("\nDATA VALIDATION:")
        print("Book dimension count: PASSED")
        print("Member dimension count: PASSED")
        print("Loan fact count: PASSED")
        print("Inventory mart count: PASSED")
        print("Loan summary count: PASSED")
        print("Available inventory validation: PASSED")

        print("\n" + "=" * 55)
        print("TRANSFORMATION SUCCESSFUL")
        print("=" * 55)

    finally:
        connection.close()


if __name__ == "__main__":
    transform_data()
