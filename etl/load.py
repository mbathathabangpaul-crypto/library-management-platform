
import csv
import json
import sqlite3

from pathlib import Path
from datetime import datetime, timezone


# LIBRARY ELT - RAW DATA LOADING

PROJECT_ROOT = Path(__file__).resolve().parents[1]

STAGING_ROOT = PROJECT_ROOT / "data" / "staging"

WAREHOUSE_ROOT = PROJECT_ROOT / "data" / "warehouse"

WAREHOUSE_DATABASE = (
    WAREHOUSE_ROOT / "library_warehouse.db"
)

SCHEMA_FILE = (
    PROJECT_ROOT / "database" / "warehouse_schema.sql"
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


def get_latest_extraction():

    folders = sorted(
        [
            folder for folder in STAGING_ROOT.iterdir()
            if folder.is_dir()
        ],
        key=lambda folder: folder.name,
        reverse=True
    )

    if not folders:
        raise FileNotFoundError(
            "No extraction folders found."
        )

    return folders[0]


def load_data():

    print("=" * 55)
    print("LIBRARY ELT - RAW DATA LOADING")
    print("=" * 55)

    # Check required files
    if not SCHEMA_FILE.exists():
        raise FileNotFoundError(
            f"Warehouse schema not found: {SCHEMA_FILE}"
        )

    if not STAGING_ROOT.exists():
        raise FileNotFoundError(
            "Staging directory does not exist."
        )

    staging_folder = get_latest_extraction()

    manifest_file = (
        staging_folder / "extraction_manifest.json"
    )

    if not manifest_file.exists():
        raise FileNotFoundError(
            "Extraction manifest not found."
        )

    with open(
        manifest_file,
        "r",
        encoding="utf-8"
    ) as file:
        manifest = json.load(file)

    batch_id = staging_folder.name

    loaded_at = datetime.now(
        timezone.utc
    ).isoformat()

    # Prepare warehouse directory
    WAREHOUSE_ROOT.mkdir(
        parents=True,
        exist_ok=True
    )

    connection = sqlite3.connect(
        WAREHOUSE_DATABASE
    )

    try:

        connection.execute(
            "PRAGMA foreign_keys = ON"
        )

        # Create warehouse tables
        with open(
            SCHEMA_FILE,
            "r",
            encoding="utf-8"
        ) as file:
            schema = file.read()

        connection.executescript(schema)

        # Load records inside one transaction
        with connection:

            existing_batch = connection.execute(
                """
                SELECT batch_id
                FROM load_batches
                WHERE batch_id = ?
                """,
                (batch_id,)
            ).fetchone()

            if existing_batch:
                raise ValueError(
                    f"Batch {batch_id} has already been loaded."
                )

            extracted_records = {}

            # Read and validate all CSV files first
            for table, expected_columns in EXPECTED_COLUMNS.items():

                print(f"\nPreparing table: {table}")

                csv_file = (
                    staging_folder / f"{table}.csv"
                )

                if not csv_file.exists():
                    raise FileNotFoundError(
                        f"Missing CSV file: {csv_file}"
                    )

                with open(
                    csv_file,
                    "r",
                    newline="",
                    encoding="utf-8-sig"
                ) as file:

                    reader = csv.DictReader(file)

                    if reader.fieldnames != expected_columns:
                        raise ValueError(
                            f"Unexpected columns in {table}.csv"
                        )

                    rows = list(reader)

                manifest_details = manifest.get(
                    "tables", {}
                ).get(table)

                if manifest_details is None:
                    raise ValueError(
                        f"Missing manifest entry for {table}."
                    )

                if (
                    manifest_details.get("record_count")
                    != len(rows)
                ):
                    raise ValueError(
                        f"Record count mismatch for {table}."
                    )

                if (
                    manifest_details.get("output_file")
                    != csv_file.name
                ):
                    raise ValueError(
                        f"Manifest filename mismatch for {table}."
                    )

                extracted_records[table] = rows

                print(
                    f"Records prepared: {len(rows)}"
                )

            # Register the extraction batch
            connection.execute(
                """
                INSERT INTO load_batches (
                    batch_id,
                    extraction_timestamp,
                    source_database,
                    loaded_at,
                    books_count,
                    members_count,
                    loans_count
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    batch_id,
                    manifest["extraction_timestamp"],
                    manifest["source_database"],
                    loaded_at,
                    len(extracted_records["books"]),
                    len(extracted_records["members"]),
                    len(extracted_records["loans"])
                )
            )

            # Load each raw table
            for table, rows in extracted_records.items():

                raw_table = f"raw_{table}"

                columns = (
                    ["batch_id", "source_id"]
                    + [
                        column
                        for column in EXPECTED_COLUMNS[table]
                        if column != "id"
                    ]
                    + ["source_file", "loaded_at"]
                )

                placeholders = ", ".join(
                    ["?"] * len(columns)
                )

                column_names = ", ".join(columns)

                insert_sql = (
                    f"INSERT INTO {raw_table} "
                    f"({column_names}) "
                    f"VALUES ({placeholders})"
                )

                values = []

                for row in rows:

                    record = [
                        batch_id,
                        row["id"]
                    ]

                    record.extend(
                        row[column]
                        for column in EXPECTED_COLUMNS[table]
                        if column != "id"
                    )

                    record.extend([
                        f"{table}.csv",
                        loaded_at
                    ])

                    values.append(tuple(record))

                connection.executemany(
                    insert_sql,
                    values
                )

                print(
                    f"Loaded into {raw_table}: "
                    f"{len(values)} records"
                )

        # Transaction committed successfully
        print("\n" + "=" * 55)
        print("RAW DATA LOADING COMPLETED SUCCESSFULLY")
        print("=" * 55)

        print(f"\nBatch ID: {batch_id}")
        print(f"Warehouse: {WAREHOUSE_DATABASE}")

        print("\nLoaded records:")

        for table in EXPECTED_COLUMNS:
            print(
                f"{table}: "
                f"{len(extracted_records[table])}"
            )

        print("\nAll records committed successfully.")

    finally:
        connection.close()


if __name__ == "__main__":
    load_data()
