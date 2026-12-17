"""Create the SQLite database and fill it with the cleaned trips.

Run clean.py first, then from the project root:
    python backend/database/load_data.py
"""
import csv
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CLEAN_FILE = ROOT / "data" / "processed" / "trips_clean.csv"
EXCLUDED_FILE = ROOT / "data" / "processed" / "excluded_log.csv"
DB_FILE = ROOT / "backend" / "database" / "urban_mobility.db"
SCHEMA_FILE = Path(__file__).with_name("schema.sql")

TRIP_COLUMNS = [
    "trip_id", "vendor_id", "pickup_hour", "pickup_datetime", "dropoff_datetime",
    "day_of_week", "passenger_count", "pickup_latitude", "pickup_longitude",
    "dropoff_latitude", "dropoff_longitude", "store_and_fwd_flag",
    "trip_duration", "distance_km", "speed_kmh",
]

# Built after loading, which is faster than updating them on every insert
INDEXES = """
CREATE INDEX idx_trips_pickup_datetime ON trips (pickup_datetime);
CREATE INDEX idx_trips_pickup_hour ON trips (pickup_hour);
CREATE INDEX idx_trips_distance ON trips (distance_km);
CREATE INDEX idx_trips_duration ON trips (trip_duration);
CREATE INDEX idx_trips_pickup_location ON trips (pickup_latitude, pickup_longitude);
CREATE INDEX idx_excluded_reason ON excluded_trips (reason);
"""


def add_excluded(connection, vendors):
    """Store the rejected rows and why each one was rejected."""
    with open(EXCLUDED_FILE, newline="", encoding="utf-8") as file, connection:
        for row in csv.DictReader(file):
            vendor = int(row["vendor_id"]) if row["vendor_id"].isdigit() else None
            if vendor is not None and vendor not in vendors:
                connection.execute("INSERT INTO vendors VALUES (?, ?)",
                                   (vendor, f"Vendor {vendor}"))
                vendors.add(vendor)
            connection.execute(
                """INSERT INTO excluded_trips (trip_id, vendor_id, pickup_datetime,
                       dropoff_datetime, passenger_count, trip_duration, reason)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (row["id"], vendor, row["pickup_datetime"], row["dropoff_datetime"],
                 row["passenger_count"], row["trip_duration"], row["reason"]))


# Make the tables, add the trips, then build the indexes
def main():
    connection = sqlite3.connect(DB_FILE)
    connection.execute("PRAGMA foreign_keys = ON")
    connection.executescript(SCHEMA_FILE.read_text(encoding="utf-8"))

    vendors, hours = set(), {}

    with open(CLEAN_FILE, newline="", encoding="utf-8") as file, connection:
        insert = (f"INSERT INTO trips ({', '.join(TRIP_COLUMNS)}) "
                  f"VALUES ({', '.join(':' + c for c in TRIP_COLUMNS)})")

        for row in csv.DictReader(file):
            row["trip_id"] = row["id"]

            # A trip's vendor and hour must exist before the trip itself
            vendor = int(row["vendor_id"])
            if vendor not in vendors:
                connection.execute("INSERT INTO vendors VALUES (?, ?)",
                                   (vendor, f"Vendor {vendor}"))
                vendors.add(vendor)

            hour = int(row["pickup_hour"])
            if hour not in hours:
                connection.execute("INSERT INTO hours VALUES (?, ?)",
                                   (hour, row["time_of_day"]))
                hours[hour] = row["time_of_day"]

            connection.execute(insert, row)

    add_excluded(connection, vendors)
    connection.executescript(INDEXES)

    for table in ("vendors", "hours", "trips", "excluded_trips"):
        count = connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
        print(f"{table}: {count:,} rows")
    broken = connection.execute("PRAGMA foreign_key_check").fetchall()
    print(f"broken relationships: {len(broken)}")
    connection.close()


if __name__ == "__main__":
    main()