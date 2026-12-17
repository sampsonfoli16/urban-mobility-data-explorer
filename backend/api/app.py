"""Flask API for the Urban Mobility Data Explorer.

Run from the project root:  python backend/api/app.py
Then open:                  http://127.0.0.1:5000
"""
import sqlite3
import sys
import threading
from pathlib import Path

from flask import Flask, abort, g, jsonify, redirect, request

ROOT = Path(__file__).resolve().parents[2]
DB_FILE = ROOT / "backend" / "database" / "urban_mobility.db"

sys.path.append(str(ROOT / "backend"))
from algorithms.clusters import cluster  # noqa: E402
from algorithms.top_zones import top_zones  # noqa: E402

# Flask also serves the dashboard files, so one command runs everything
app = Flask(__name__, static_folder=str(ROOT / "frontend"), static_url_path="")
cache = {}  # results of slow queries; the data never changes while running


# URL parameter -> (SQL condition, type of the value)
FILTERS = {
    # the + stops SQLite using the date index, which is far slower for wide date ranges
    "date_from": ("+pickup_datetime >= ?", str),
    "date_to": ("+pickup_datetime < date(?, '+1 day')", str),
    "hour": ("trips.pickup_hour = ?", int),
    "time_of_day": ("hours.time_of_day = ?", str),
    "day": ("day_of_week = ?", str),
    "passengers": ("passenger_count = ?", int),
    "vendor": ("vendor_id = ?", int),
    "trip_id": ("trip_id = ?", str),
    "min_distance": ("distance_km >= ?", float),
    "max_distance": ("distance_km <= ?", float),
    "min_duration": ("trip_duration >= ?", int),
    "max_duration": ("trip_duration <= ?", int),
    "min_lat": ("pickup_latitude >= ?", float),
    "max_lat": ("pickup_latitude <= ?", float),
    "min_lon": ("pickup_longitude >= ?", float),
    "max_lon": ("pickup_longitude <= ?", float),
}

SORT_COLUMNS = {
    "time": "pickup_datetime",
    "distance": "distance_km",
    "duration": "trip_duration",
    "speed": "speed_kmh",
}

TRIPS_FROM = "FROM trips JOIN hours ON hours.hour = trips.pickup_hour"


def database():
    """One read-only connection per request."""
    if "db" not in g:
        g.db = sqlite3.connect(f"{DB_FILE.as_uri()}?mode=ro", uri=True)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_database(_error):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def number_arg(name, default, lowest, highest):
    value = request.args.get(name, default, type=int)
    return max(lowest, min(value, highest))


def build_where():
    """Turn the filters in the URL into a WHERE clause with safe placeholders."""
    conditions, values = [], []
    for name, (condition, convert) in FILTERS.items():
        text = request.args.get(name, "")
        if not text:
            continue
        try:
            values.append(convert(text))
        except ValueError:
            abort(400, description=f"Invalid value for {name}")
        conditions.append(condition)
    where = "WHERE " + " AND ".join(conditions) if conditions else ""
    return where, values


@app.errorhandler(400)
@app.errorhandler(404)
def error_as_json(error):
    return jsonify(error=error.description), error.code


# Total trips and averages. Takes any of the filters above.
@app.get("/api/summary")
def summary():
    where, values = build_where()
    row = database().execute(
        f"""SELECT COUNT(*) AS total_trips,
                   ROUND(AVG(distance_km), 2) AS avg_distance_km,
                   ROUND(AVG(trip_duration) / 60.0, 2) AS avg_duration_min,
                   ROUND(AVG(speed_kmh), 2) AS avg_speed_kmh,
                   ROUND(AVG(passenger_count), 2) AS avg_passengers
            {TRIPS_FROM} {where}""", values).fetchone()
    return jsonify(dict(row))


# List of trips, one page at a time. Also takes sort, order, page, per_page.
@app.get("/api/trips")
def trips():
    where, values = build_where()
    column = SORT_COLUMNS.get(request.args.get("sort", "time"))
    if column is None:
        abort(400, description="sort must be time, distance, duration or speed")
    direction = "DESC" if request.args.get("order") == "desc" else "ASC"
    page = number_arg("page", 1, 1, 100_000)
    per_page = number_arg("per_page", 25, 1, 100)

    total = database().execute(
        f"SELECT COUNT(*) {TRIPS_FROM} {where}", values).fetchone()[0]
    rows = database().execute(
        f"""SELECT trips.*, hours.time_of_day {TRIPS_FROM} {where}
            ORDER BY {column} {direction} LIMIT ? OFFSET ?""",
        values + [per_page, (page - 1) * per_page]).fetchall()

    return jsonify(total=total, page=page, per_page=per_page,
                   trips=[dict(row) for row in rows])


# Everything about one trip
@app.get("/api/trips/<trip_id>")
def trip_details(trip_id):
    row = database().execute(
        f"""SELECT trips.*, hours.time_of_day, vendors.name AS vendor_name
            {TRIPS_FROM} JOIN vendors ON vendors.vendor_id = trips.vendor_id
            WHERE trip_id = ?""", (trip_id,)).fetchone()
    if row is None:
        abort(404, description="Trip not found")
    return jsonify(dict(row))


# Number of trips and average speed for each hour
@app.get("/api/hourly")
def hourly():
    where, values = build_where()
    rows = database().execute(
        f"""SELECT trips.pickup_hour AS hour,
                   COUNT(*) AS trips,
                   ROUND(AVG(speed_kmh), 2) AS avg_speed_kmh
            {TRIPS_FROM} {where}
            GROUP BY trips.pickup_hour ORDER BY trips.pickup_hour""",
        values).fetchall()
    return jsonify([dict(row) for row in rows])


# Busiest pickup areas. k is how many to return.
@app.get("/api/top-zones")
def busiest_zones():
    where, values = build_where()
    k = number_arg("k", 10, 1, 100)
    end = "dropoff" if request.args.get("type") == "dropoff" else "pickup"
    points = database().execute(
        f"SELECT {end}_latitude, {end}_longitude {TRIPS_FROM} {where}", values)
    return jsonify(top_zones(points, k))


def grouped(columns, group_by):
    """Count trips per group, using the filters from the URL."""
    where, values = build_where()
    rows = database().execute(
        f"""SELECT {columns}, COUNT(*) AS trips {TRIPS_FROM} {where}
            GROUP BY {group_by}""", values).fetchall()
    return jsonify([dict(row) for row in rows])


# Trips for each day of the week
@app.get("/api/weekday")
def weekday():
    return grouped("day_of_week AS day", "day_of_week")


# Trips for every day and hour pair, for the heatmap
@app.get("/api/heatmap")
def heatmap():
    return grouped("day_of_week AS day, trips.pickup_hour AS hour",
                   "day_of_week, trips.pickup_hour")


# How long trips take, in four bands
@app.get("/api/durations")
def durations():
    band = """CASE WHEN trip_duration < 300 THEN 'Under 5 min'
                   WHEN trip_duration < 600 THEN '5-10 min'
                   WHEN trip_duration < 900 THEN '10-15 min'
                   ELSE '15 min or more' END"""
    return grouped(f"{band} AS band", "band")


# How many rows the cleaning step removed, and why
@app.get("/api/data-quality")
def data_quality():
    rows = database().execute(
        "SELECT reason, COUNT(*) AS total FROM excluded_trips GROUP BY reason ORDER BY total DESC")
    reasons = {row["reason"]: row["total"] for row in rows}
    kept = database().execute("SELECT COUNT(*) FROM trips").fetchone()[0]
    return jsonify(kept=kept, excluded=reasons)


# The rejected rows themselves, one page at a time. Takes reason and page.
@app.get("/api/excluded")
def excluded():
    reason = request.args.get("reason", "")
    where, values = ("WHERE reason = ?", [reason]) if reason else ("", [])
    page = number_arg("page", 1, 1, 100_000)
    total = database().execute(f"SELECT COUNT(*) FROM excluded_trips {where}", values).fetchone()[0]
    rows = database().execute(
        f"""SELECT excluded_trips.*, vendors.name AS vendor_name FROM excluded_trips
            LEFT JOIN vendors ON vendors.vendor_id = excluded_trips.vendor_id
            {where} ORDER BY exclusion_id LIMIT 10 OFFSET ?""",
        values + [(page - 1) * 10]).fetchall()
    return jsonify(total=total, page=page, trips=[dict(row) for row in rows])


# Six pickup hotspots, found with k-means
@app.get("/api/clusters")
def clusters():
    where, values = build_where()
    points = database().execute(
        f"SELECT pickup_latitude, pickup_longitude {TRIPS_FROM} {where}", values)
    return jsonify(cluster(top_zones(points, 100_000)))


# The dashboard's home page
@app.get("/")
def home():
    return redirect("/html/index.html")


# Reuse the answer when the same address is asked for again
@app.before_request
def read_cache():
    if request.full_path in cache:
        return app.response_class(cache[request.full_path], mimetype="application/json")


@app.after_request
def save_cache(response):
    if request.path.startswith("/api/") and response.status_code == 200 and len(cache) < 200:
        cache[request.full_path] = response.get_data()
    return response


def warm_cache():
    """Work out the dashboard's main figures in advance, so pages open quickly."""
    client = app.test_client()
    for address in ("/api/summary", "/api/weekday", "/api/durations", "/api/hourly",
                    "/api/heatmap", "/api/top-zones?k=30", "/api/top-zones?k=8",
                    "/api/clusters", "/api/data-quality",
                    "/api/trips?sort=time&order=desc&per_page=4"):
        client.get(address)
    print("Dashboard figures are ready.")

    # then the other periods in the dropdown (same addresses the pages ask for)
    for start, end in (("2016-06-01", "2016-06-30"), ("2016-03-01", "2016-03-31"),
                       ("2016-01-01", "2016-01-31")):
        dates = f"date_from={start}&date_to={end}"
        for name in ("summary", "weekday", "durations", "hourly", "heatmap", "clusters"):
            client.get(f"/api/{name}?{dates}")
        client.get(f"/api/top-zones?{dates}&k=30")
        client.get(f"/api/top-zones?{dates}&k=8")
        client.get(f"/api/trips?{dates}&sort=time&order=desc&per_page=4")
    print("All periods are ready.")


if __name__ == "__main__":
    threading.Thread(target=warm_cache, daemon=True).start()
    app.run()
