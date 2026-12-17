-- Database design for the Urban Mobility Data Explorer (SQLite)

DROP TABLE IF EXISTS excluded_trips;
DROP TABLE IF EXISTS trips;
DROP TABLE IF EXISTS vendors;
DROP TABLE IF EXISTS hours;

-- One row per taxi data provider
CREATE TABLE vendors (
    vendor_id INTEGER PRIMARY KEY,
    name      TEXT NOT NULL
);

-- One row per hour of the day, so each time-of-day label is stored only once
CREATE TABLE hours (
    hour        INTEGER PRIMARY KEY CHECK (hour BETWEEN 0 AND 23),
    time_of_day TEXT NOT NULL
);

-- Main table. trip_duration is in seconds.
CREATE TABLE trips (
    trip_id            TEXT PRIMARY KEY,
    vendor_id          INTEGER NOT NULL REFERENCES vendors (vendor_id),
    pickup_hour        INTEGER NOT NULL REFERENCES hours (hour),
    pickup_datetime    TEXT NOT NULL,
    dropoff_datetime   TEXT NOT NULL,
    day_of_week        TEXT NOT NULL,
    passenger_count    INTEGER NOT NULL CHECK (passenger_count BETWEEN 1 AND 6),
    pickup_latitude    REAL NOT NULL,
    pickup_longitude   REAL NOT NULL,
    dropoff_latitude   REAL NOT NULL,
    dropoff_longitude  REAL NOT NULL,
    store_and_fwd_flag TEXT NOT NULL CHECK (store_and_fwd_flag IN ('Y', 'N')),
    trip_duration      INTEGER NOT NULL CHECK (trip_duration > 0),
    distance_km        REAL NOT NULL CHECK (distance_km > 0),
    speed_kmh          REAL NOT NULL CHECK (speed_kmh > 0)
);

-- Rows the cleaning step rejected. Values are kept as they were in the raw file.
CREATE TABLE excluded_trips (
    exclusion_id     INTEGER PRIMARY KEY,
    trip_id          TEXT,
    vendor_id        INTEGER REFERENCES vendors (vendor_id),
    pickup_datetime  TEXT,
    dropoff_datetime TEXT,
    passenger_count  TEXT,
    trip_duration    TEXT,
    reason           TEXT NOT NULL
);