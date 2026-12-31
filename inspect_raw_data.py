import sqlite3
from pathlib import Path

database = Path("data/warehouse/library_warehouse.db")
connection = sqlite3.connect(database)

connection.row_factory = sqlite3.Row

print("=" * 55)
print("RAW DATA INSPECTION")
print("=" * 55)

for table in ["raw_books", "raw_members", "raw_loans"]:

    print(f"\nTABLE: {table}")

    rows = connection.execute(
        f'SELECT * FROM "{table}" LIMIT 3'
    ).fetchall()

    for row in rows:
        print(dict(row))

print("\nLOAN STATUS VALUES")

statuses = connection.execute("""
    SELECT
        returned_at,
        COUNT(*) AS record_count
    FROM raw_loans
    GROUP BY returned_at
""").fetchall()

for row in statuses:
    print(dict(row))

print("\nLATEST BATCH")

batch = connection.execute("""
    SELECT *
    FROM load_batches
    ORDER BY loaded_at DESC
    LIMIT 1
""").fetchone()

print(dict(batch) if batch else "No batches found")

connection.close()
