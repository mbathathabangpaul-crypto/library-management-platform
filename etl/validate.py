import csv
import json
import sqlite3
import sys

from pathlib import Path


# LIBRARY MANAGEMENT PLATFORM
# COMPLETE ELT DATA QUALITY VALIDATION

PROJECT_ROOT = Path(__file__).resolve().parents[1]
STAGING_ROOT = PROJECT_ROOT / "data" / "staging"

WAREHOUSE_DATABASE = (
    PROJECT_ROOT / "data" / "warehouse" / "library_warehouse.db"
)

EXPECTED_COLUMNS = {
    "books": [
        "id", "title", "author", "isbn",
        "subject", "total_copies", "created_at"
    ],
    "members": [
        "id", "membership_number", "full_name",
        "email", "status", "joined_at", "phone"
    ],
    "loans": [
        "id", "book_id", "member_id",
        "loan_date", "due_date", "returned_at",
        "created_at"
    ]
}


def validate_staging(errors):
    print("=" * 55)
    print("STAGING DATA QUALITY VALIDATION")
    print("=" * 55)

    if not STAGING_ROOT.exists():
        raise FileNotFoundError("Staging directory not found.")

    folders = sorted(
        [folder for folder in STAGING_ROOT.iterdir() if folder.is_dir()],
        key=lambda folder: folder.name,
        reverse=True
    )

    if not folders:
        raise FileNotFoundError("No extraction folders found.")

    staging_folder = folders[0]
    manifest_file = staging_folder / "extraction_manifest.json"

    if not manifest_file.exists():
        raise FileNotFoundError("Extraction manifest not found.")

    with open(manifest_file, encoding="utf-8") as file:
        manifest = json.load(file)

    extracted_data = {}

    print(f"\nValidating extraction: {staging_folder.name}")

    for table, expected_columns in EXPECTED_COLUMNS.items():
        print(f"\nChecking table: {table}")

        csv_file = staging_folder / f"{table}.csv"

        if not csv_file.exists():
            errors.append(f"{table}: CSV file is missing.")
            print("FAILED: CSV file missing.")
            continue

        with open(
            csv_file,
            "r",
            newline="",
            encoding="utf-8-sig"
        ) as file:

            reader = csv.DictReader(file)
            actual_columns = reader.fieldnames or []

            if actual_columns != expected_columns:
                errors.append(
                    f"{table}: Unexpected columns. "
                    f"Found {actual_columns}"
                )
                print("FAILED: Column validation.")
                continue

            rows = list(reader)

        extracted_data[table] = rows

        manifest_details = manifest.get("tables", {}).get(table)

        if manifest_details is None:
            errors.append(f"{table}: Missing manifest entry.")

        elif manifest_details.get("record_count") != len(rows):
            errors.append(
                f"{table}: Manifest count does not match CSV count."
            )

        ids = [row["id"] for row in rows]

        if any(not value for value in ids):
            errors.append(f"{table}: Missing primary key.")

        if len(ids) != len(set(ids)):
            errors.append(f"{table}: Duplicate primary keys found.")

        print(f"Records checked: {len(rows)}")
        print("Column validation: PASSED")

    if all(
        table in extracted_data
        for table in ["books", "members", "loans"]
    ):

        book_ids = {
            row["id"] for row in extracted_data["books"]
        }

        member_ids = {
            row["id"] for row in extracted_data["members"]
        }

        for loan in extracted_data["loans"]:

            if loan["book_id"] not in book_ids:
                errors.append(
                    f"Loan {loan['id']}: Referenced book does not exist."
                )

            if loan["member_id"] not in member_ids:
                errors.append(
                    f"Loan {loan['id']}: Referenced member does not exist."
                )

        print("\nLoan relationship validation completed.")

    return staging_folder.name, extracted_data


def validate_warehouse(batch_id, extracted_data, errors):
    print("\n" + "=" * 55)
    print("WAREHOUSE DATA QUALITY VALIDATION")
    print("=" * 55)

    if not WAREHOUSE_DATABASE.exists():
        errors.append("Warehouse database does not exist.")
        return

    connection = sqlite3.connect(WAREHOUSE_DATABASE)
    connection.row_factory = sqlite3.Row

    try:
        batch = connection.execute("""
            SELECT *
            FROM load_batches
            WHERE batch_id = ?
        """, (batch_id,)).fetchone()

        if not batch:
            errors.append(
                f"Warehouse: Batch {batch_id} was not found."
            )
            return

        expected_counts = {
            "books": batch["books_count"],
            "members": batch["members_count"],
            "loans": batch["loans_count"],
        }

        print(f"\nValidating warehouse batch: {batch_id}")

        # 1. Validate raw warehouse records.
        raw_tables = {
            "books": "raw_books",
            "members": "raw_members",
            "loans": "raw_loans",
        }

        for source, table in raw_tables.items():
            actual = connection.execute(
                f"SELECT COUNT(*) FROM {table} WHERE batch_id = ?",
                (batch_id,)
            ).fetchone()[0]

            expected = expected_counts[source]

            if actual != expected:
                errors.append(
                    f"{table}: Expected {expected}, found {actual}."
                )
                print(f"{table}: FAILED")
            else:
                print(f"{table}: PASSED ({actual} records)")

            if source in extracted_data:
                if actual != len(extracted_data[source]):
                    errors.append(
                        f"{table}: Count does not match staging CSV."
                    )

        # 2. Validate dimensions and fact table counts.
        dimension_tables = {
            "dim_books": "books",
            "dim_members": "members",
            "fact_loans": "loans",
        }

        for table, source in dimension_tables.items():
            actual = connection.execute(
                f"SELECT COUNT(*) FROM {table} WHERE batch_id = ?",
                (batch_id,)
            ).fetchone()[0]

            expected = expected_counts[source]

            if actual != expected:
                errors.append(
                    f"{table}: Expected {expected}, found {actual}."
                )
                print(f"{table}: FAILED")
            else:
                print(f"{table}: PASSED ({actual} records)")

        # 3. Validate foreign-key relationships.
        invalid_book_links = connection.execute("""
            SELECT COUNT(*)
            FROM fact_loans AS f
            WHERE f.batch_id = ?
              AND NOT EXISTS (
                  SELECT 1
                  FROM dim_books AS b
                  WHERE b.batch_id = f.batch_id
                    AND b.book_id = f.book_id
              )
        """, (batch_id,)).fetchone()[0]

        invalid_member_links = connection.execute("""
            SELECT COUNT(*)
            FROM fact_loans AS f
            WHERE f.batch_id = ?
              AND NOT EXISTS (
                  SELECT 1
                  FROM dim_members AS m
                  WHERE m.batch_id = f.batch_id
                    AND m.member_id = f.member_id
              )
        """, (batch_id,)).fetchone()[0]

        if invalid_book_links:
            errors.append(
                f"Warehouse: {invalid_book_links} invalid book references."
            )

        if invalid_member_links:
            errors.append(
                f"Warehouse: {invalid_member_links} invalid member references."
            )

        if not invalid_book_links and not invalid_member_links:
            print("Fact table relationships: PASSED")

        # 4. Validate loan statuses.
        invalid_statuses = connection.execute("""
            SELECT COUNT(*)
            FROM fact_loans
            WHERE batch_id = ?
              AND (
                  loan_status NOT IN ('returned', 'borrowed', 'overdue')
                  OR loan_status != CASE
                      WHEN returned_at IS NOT NULL
                          THEN 'returned'
                      WHEN date(due_date) < date('now')
                          THEN 'overdue'
                      ELSE 'borrowed'
                  END
              )
        """, (batch_id,)).fetchone()[0]

        if invalid_statuses:
            errors.append(
                f"Warehouse: {invalid_statuses} invalid loan statuses."
            )
            print("Loan status validation: FAILED")
        else:
            print("Loan status validation: PASSED")

        # 5. Validate inventory calculations.
        inventory_rows = connection.execute("""
            SELECT
                b.book_id,
                b.total_copies,
                m.total_copies AS mart_total,
                m.borrowed_copies,
                m.available_copies,
                COUNT(f.loan_id) AS expected_borrowed
            FROM dim_books AS b
            LEFT JOIN fact_loans AS f
                ON f.batch_id = b.batch_id
                AND f.book_id = b.book_id
                AND f.loan_status IN ('borrowed', 'overdue')
            LEFT JOIN mart_book_inventory AS m
                ON m.batch_id = b.batch_id
                AND m.book_id = b.book_id
            WHERE b.batch_id = ?
            GROUP BY
                b.batch_id,
                b.book_id,
                b.total_copies,
                m.total_copies,
                m.borrowed_copies,
                m.available_copies
        """, (batch_id,)).fetchall()

        inventory_errors = 0

        for row in inventory_rows:
            if (
                row["mart_total"] is None
                or row["borrowed_copies"] is None
                or row["available_copies"] is None
            ):
                inventory_errors += 1
                continue

            if (
                row["mart_total"] != row["total_copies"]
                or row["borrowed_copies"] != row["expected_borrowed"]
                or row["available_copies"]
                    != row["total_copies"] - row["expected_borrowed"]
                or row["available_copies"] < 0
            ):
                inventory_errors += 1

        if len(inventory_rows) != expected_counts["books"]:
            errors.append("Inventory mart record count mismatch.")

        if inventory_errors:
            errors.append(
                f"Inventory mart: {inventory_errors} incorrect records."
            )
            print("Inventory calculations: FAILED")
        else:
            print("Inventory calculations: PASSED")

        # 6. Validate loan summary totals.
        expected_summary = {
            row["loan_status"]: row["loan_count"]
            for row in connection.execute("""
                SELECT loan_status, COUNT(*) AS loan_count
                FROM fact_loans
                WHERE batch_id = ?
                GROUP BY loan_status
            """, (batch_id,))
        }

        actual_summary = {
            row["loan_status"]: row["loan_count"]
            for row in connection.execute("""
                SELECT loan_status, loan_count
                FROM mart_loan_summary
                WHERE batch_id = ?
            """, (batch_id,))
        }

        if expected_summary != actual_summary:
            errors.append(
                "Loan summary mart does not match the fact table."
            )
            print("Loan summary validation: FAILED")
        else:
            print("Loan summary validation: PASSED")

        # 7. Validate total mart records.
        mart_count = connection.execute("""
            SELECT COUNT(*)
            FROM mart_book_inventory
            WHERE batch_id = ?
        """, (batch_id,)).fetchone()[0]

        if mart_count != expected_counts["books"]:
            errors.append("Inventory mart count mismatch.")

        print("\nWarehouse validation checks completed.")

    except sqlite3.Error as error:
        errors.append(f"Warehouse SQL validation error: {error}")

    finally:
        connection.close()


def validate_data():
    errors = []

    batch_id, extracted_data = validate_staging(errors)

    if all(
        table in extracted_data
        for table in ["books", "members", "loans"]
    ):
        validate_warehouse(batch_id, extracted_data, errors)

    print("\n" + "=" * 55)
    print("COMPLETE ELT DATA QUALITY REPORT")
    print("=" * 55)

    if errors:
        print(f"\nVALIDATION FAILED: {len(errors)} issue(s) found.")

        for error in errors:
            print(f"- {error}")

        sys.exit(1)

    total_records = sum(
        len(rows) for rows in extracted_data.values()
    )

    print("\nAll staging and warehouse checks passed.")
    print(f"Books: {len(extracted_data['books'])}")
    print(f"Members: {len(extracted_data['members'])}")
    print(f"Loans: {len(extracted_data['loans'])}")
    print(f"Total source records validated: {total_records}")

    print("\nCOMPLETE ELT DATA QUALITY VALIDATION SUCCESSFUL")


if __name__ == "__main__":
    validate_data()
