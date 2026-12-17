"""Group busy pickup squares into hotspots with a hand-written k-means.

1. Start from the k busiest squares that are at least 2 km apart.
2. Give every square to its nearest centre.
3. Move each centre to the average position of its trips.
4. Repeat 2 and 3 until the centres stop moving.

With m squares, k clusters and i rounds:  time O(i * m * k), space O(m + k)
"""
import math

KM_PER_DEGREE = 111.0
LON_SCALE = math.cos(math.radians(40.75))  # a degree of longitude is shorter in New York


def distance_km(a, b):
    north = (a[0] - b[0]) * KM_PER_DEGREE
    east = (a[1] - b[1]) * KM_PER_DEGREE * LON_SCALE
    return math.sqrt(north * north + east * east)


def cluster(squares, k=6, rounds=30):
    """squares: list of {latitude, longitude, trips}, busiest first."""
    centres = []
    for square in squares:
        point = (square["latitude"], square["longitude"])
        if all(distance_km(point, centre) >= 2 for centre in centres):
            centres.append(point)
        if len(centres) == k:
            break

    totals = []
    for _ in range(rounds):
        totals = [[0.0, 0.0, 0] for _ in centres]  # latitude sum, longitude sum, trips
        for square in squares:
            point = (square["latitude"], square["longitude"])
            nearest = 0
            for i in range(1, len(centres)):
                if distance_km(point, centres[i]) < distance_km(point, centres[nearest]):
                    nearest = i
            total = totals[nearest]
            total[0] += square["latitude"] * square["trips"]
            total[1] += square["longitude"] * square["trips"]
            total[2] += square["trips"]

        moved = [(t[0] / t[2], t[1] / t[2]) if t[2] else centres[i] for i, t in enumerate(totals)]
        if moved == centres:
            break
        centres = moved

    return [{"latitude": round(centre[0], 4), "longitude": round(centre[1], 4), "trips": total[2]}
            for centre, total in zip(centres, totals)]