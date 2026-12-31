
import sqlite3
from pathlib import Path

DATABASE_PATH = (
    Path(__file__).resolve().parent.parent
    / "instance"
    / "library_management.db"
)

def inspect_database():
    print("=" * 55)
    print("LIBRARY SOURCE DATABASE INSPECTION")
    print("=" * 55)

    if not DATABASE_PATH.exists():
        print("ERROR: Database file was not found.")
        return

    connection = sqlite3.connect(DATABASE_PATH)

    try:
        tables = connection.execute("""
            SELECT name
            FROM sqlite_master
            WHERE type = 'table'
            AND name NOT LIKE 'sqlite_%'
            ORDER BY name;
        """).fetchall()

        for (table_name,) in tables:
            print(f"\nTABLE: {table_name}")

            columns = connection.execute(
                f'PRAGMA table_info("{table_name}")'
            ).fetchall()

            for column in columns:
                print(
                    f"  Column: {column[1]} | "
                    f"Type: {column[2]} | "
                    f"Primary Key: {column[5]}"
                )

            count = connection.execute(
                f'SELECT COUNT(*) FROM "{table_name}"'
            ).fetchone()[0]

            print(f"  Total records: {count}")

    finally:
        connection.close()

    print("\nDatabase inspection completed.")

if __name__ == "__main__":
    inspect_database()
