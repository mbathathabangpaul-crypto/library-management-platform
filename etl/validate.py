
import csv
import json
import sys

from pathlib import Path


# LIBRARY ELT - DATA QUALITY VALIDATION

PROJECT_ROOT = Path(__file__).resolve().parents[1]
STAGING_ROOT = PROJECT_ROOT / "data" / "staging"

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


def validate_data():

    print("=" * 55)
    print("LIBRARY ELT - DATA QUALITY VALIDATION")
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

    errors = []
    extracted_data = {}

    print(f"\nValidating extraction: {staging_folder.name}")

    # Validate individual CSV files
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

        # Validate manifest
        manifest_details = manifest.get("tables", {}).get(table)

        if manifest_details is None:
            errors.append(f"{table}: Missing manifest entry.")
        elif manifest_details.get("record_count") != len(rows):
            errors.append(
                f"{table}: Manifest count does not match CSV count."
            )

        # Validate primary keys
        ids = [row["id"] for row in rows]

        if any(not value for value in ids):
            errors.append(f"{table}: Missing primary key.")

        if len(ids) != len(set(ids)):
            errors.append(f"{table}: Duplicate primary keys found.")

        print(f"Records checked: {len(rows)}")
        print("Column validation: PASSED")

    # Validate loan relationships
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

    # Final validation report
    print("\n" + "=" * 55)
    print("DATA QUALITY VALIDATION REPORT")
    print("=" * 55)

    if errors:
        print(f"\nVALIDATION FAILED: {len(errors)} issue(s) found.")

        for error in errors:
            print(f"- {error}")

        sys.exit(1)

    total_records = sum(
        len(rows) for rows in extracted_data.values()
    )

    print("\nAll validation checks passed.")
    print(f"Books: {len(extracted_data['books'])}")
    print(f"Members: {len(extracted_data['members'])}")
    print(f"Loans: {len(extracted_data['loans'])}")
    print(f"Total records validated: {total_records}")

    print("\nDATA QUALITY VALIDATION SUCCESSFUL")


if __name__ == "__main__":
    validate_data()
