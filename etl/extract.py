
import sqlite3
import csv
import json

from pathlib import Path
from datetime import datetime, timezone



# LIBRARY ELT - DATA EXTRACTION


PROJECT_ROOT = Path(__file__).resolve().parents[1]

SOURCE_DATABASE = (
    PROJECT_ROOT / "instance" / "library_management.db"
)

STAGING_ROOT = PROJECT_ROOT / "data" / "staging"

TABLES_TO_EXTRACT = [
    "books",
    "members",
    "loans"
]


def extract_data():

    print("=" * 55)
    print("LIBRARY ELT - DATA EXTRACTION")
    print("=" * 55)

    # Check whether source database exists
    if not SOURCE_DATABASE.exists():
        raise FileNotFoundError(
            f"Source database not found: {SOURCE_DATABASE}"
        )

    # Create a unique extraction folder
    timestamp = datetime.now(timezone.utc).strftime(
        "%Y%m%d_%H%M%S"
    )

    staging_folder = STAGING_ROOT / timestamp
    staging_folder.mkdir(parents=True, exist_ok=True)

    manifest = {
        "extraction_timestamp": datetime.now(
            timezone.utc
        ).isoformat(),
        "source_database": str(SOURCE_DATABASE),
        "tables": {}
    }

    # Open SQLite in read-only mode
    database_uri = SOURCE_DATABASE.as_uri() + "?mode=ro"

    with sqlite3.connect(
        database_uri,
        uri=True
    ) as connection:

        for table in TABLES_TO_EXTRACT:

            print(f"\nExtracting table: {table}")

            cursor = connection.execute(
                f'SELECT * FROM "{table}"'
            )

            columns = [
                description[0]
                for description in cursor.description
            ]

            records = cursor.fetchall()

            output_file = staging_folder / f"{table}.csv"

            # Save original records to CSV
            with open(
                output_file,
                "w",
                newline="",
                encoding="utf-8"
            ) as csv_file:

                writer = csv.writer(csv_file)

                writer.writerow(columns)
                writer.writerows(records)

            manifest["tables"][table] = {
                "record_count": len(records),
                "columns": columns,
                "output_file": output_file.name
            }

            print(f"Records extracted: {len(records)}")
            print(f"Output file: {output_file}")

    # Save extraction manifest
    manifest_file = (
        staging_folder / "extraction_manifest.json"
    )

    with open(
        manifest_file,
        "w",
        encoding="utf-8"
    ) as json_file:

        json.dump(
            manifest,
            json_file,
            indent=4
        )

    print("\n" + "=" * 55)
    print("EXTRACTION COMPLETED SUCCESSFULLY")
    print("=" * 55)

    print(f"\nStaging directory: {staging_folder}")

    for table, details in manifest["tables"].items():
        print(
            f"{table}: {details['record_count']} records"
        )

    print("\nManifest created successfully.")


if __name__ == "__main__":
    extract_data()
