"""Clean the raw NYC taxi trip data and add derived features.

Reads   data/train/train.csv
Writes  data/processed/trips_clean.csv     rows that passed every rule
        data/processed/excluded_log.csv    rejected rows, each with its reason

Run from the project root:  python backend/data_processing/clean.py
"""
import csv
import math
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW_FILE = ROOT / "data" / "train" / "train.csv"
OUT_DIR = ROOT / "data" / "processed"

# Cleaning limits
NYC_LAT = (40.49, 40.92)
NYC_LON = (-74.27, -73.68)
MIN_SECONDS, MAX_SECONDS = 60, 3 * 60 * 60
MIN_PASSENGERS, MAX_PASSENGERS = 1, 6
MIN_KM = 0.1
MIN_SPEED_KMH, MAX_SPEED_KMH = 1, 100

CLEAN_COLUMNS = [
    "id", "vendor_id", "pickup_datetime", "dropoff_datetime", "passenger_count",
    "pickup_longitude", "pickup_latitude", "dropoff_longitude", "dropoff_latitude",
    "store_and_fwd_flag", "trip_duration",
    # derived features
    "distance_km", "speed_kmh", "pickup_hour", "day_of_week", "time_of_day",
]


def haversine_km(lat1, lon1, lat2, lon2):
    """Straight-line distance between two points on the Earth's surface."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    a = (math.sin((phi2 - phi1) / 2) ** 2
         + math.cos(phi1) * math.cos(phi2)
         * math.sin(math.radians(lon2 - lon1) / 2) ** 2)
    return 2 * 6371 * math.asin(math.sqrt(a))


# Group the hour into a part of the day
def time_of_day(hour):
    if 7 <= hour < 10:
        return "morning_rush"
    if 10 <= hour < 16:
        return "midday"
    if 16 <= hour < 20:
        return "evening_rush"
    if 20 <= hour:
        return "evening"
    return "night"


# Is the point inside the box around New York?
def in_nyc(lat, lon):
    return NYC_LAT[0] <= lat <= NYC_LAT[1] and NYC_LON[0] <= lon <= NYC_LON[1]


def clean_row(row):
    """Return (clean_record, None) for a good row, or (None, reason)."""
    if any(value is None or not value.strip() for value in row.values()):
        return None, "missing_value"

    try:
        pickup = datetime.fromisoformat(row["pickup_datetime"])
        dropoff = datetime.fromisoformat(row["dropoff_datetime"])
        passengers = int(row["passenger_count"])
        seconds = int(row["trip_duration"])
        lat1 = float(row["pickup_latitude"])
        lon1 = float(row["pickup_longitude"])
        lat2 = float(row["dropoff_latitude"])
        lon2 = float(row["dropoff_longitude"])
    except ValueError:
        return None, "invalid_format"

    if not MIN_PASSENGERS <= passengers <= MAX_PASSENGERS:
        return None, "invalid_passenger_count"
    if not (in_nyc(lat1, lon1) and in_nyc(lat2, lon2)):
        return None, "outside_nyc"
    if seconds < MIN_SECONDS:
        return None, "duration_too_short"
    if seconds > MAX_SECONDS:
        return None, "duration_too_long"

    distance = haversine_km(lat1, lon1, lat2, lon2)
    if distance < MIN_KM:
        return None, "distance_too_small"

    speed = distance / (seconds / 3600)
    if speed < MIN_SPEED_KMH:
        return None, "speed_too_low"
    if speed > MAX_SPEED_KMH:
        return None, "speed_too_high"

    record = dict(row)
    record.update({
        "pickup_latitude": round(lat1, 6),
        "pickup_longitude": round(lon1, 6),
        "dropoff_latitude": round(lat2, 6),
        "dropoff_longitude": round(lon2, 6),
        "distance_km": round(distance, 3),
        "speed_kmh": round(speed, 2),
        "pickup_hour": pickup.hour,
        "day_of_week": pickup.strftime("%A"),
        "time_of_day": time_of_day(pickup.hour),
    })
    return record, None


# Go through the file, save good trips and log the bad ones
def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    seen = set()
    reasons = {}
    total = kept = 0

    with open(RAW_FILE, newline="", encoding="utf-8") as raw, \
         open(OUT_DIR / "trips_clean.csv", "w", newline="", encoding="utf-8") as good, \
         open(OUT_DIR / "excluded_log.csv", "w", newline="", encoding="utf-8") as bad:
        reader = csv.DictReader(raw)
        clean_writer = csv.DictWriter(good, fieldnames=CLEAN_COLUMNS)
        log_writer = csv.DictWriter(bad, fieldnames=reader.fieldnames + ["reason"],
                                    extrasaction="ignore")
        clean_writer.writeheader()
        log_writer.writeheader()

        for row in reader:
            total += 1
            # A duplicate is the same trip repeated, even under a different id.
            key = "|".join(str(v) for k, v in row.items() if k != "id")
            if key in seen:
                record, reason = None, "duplicate"
            else:
                seen.add(key)
                record, reason = clean_row(row)

            if record:
                clean_writer.writerow(record)
                kept += 1
            else:
                log_writer.writerow({**row, "reason": reason})
                reasons[reason] = reasons.get(reason, 0) + 1

    print(f"Read {total:,} rows, kept {kept:,}, excluded {total - kept:,}")
    for reason, count in reasons.items():
        print(f"  {reason}: {count:,}")


if __name__ == "__main__":
    main()
