import sqlite3
from pathlib import Path

database = Path("data/warehouse/library_warehouse.db")

connection = sqlite3.connect(database)

print("\nWAREHOUSE TABLES")
print("=" * 50)

tables = connection.execute("""
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
    ORDER BY name
""").fetchall()

for table in tables:
    print(f"\nTABLE: {table[0]}")

    columns = connection.execute(
        f'PRAGMA table_info("{table[0]}")'
    ).fetchall()

    for column in columns:
        print(f"  {column[1]} ({column[2]})")

connection.close()
