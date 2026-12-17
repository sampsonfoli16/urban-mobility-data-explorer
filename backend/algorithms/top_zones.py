"""Find the busiest pickup areas without built-in grouping or sorting tools.

1. Divide the city into small grid squares.
2. Count pickups per square in our own hash table.
3. Order the squares with our own merge sort and keep the first k.

With n trips and m different squares:
    time  O(n + m log m)   (counting is O(n) on average)
    space O(m)
"""

CELL_DEGREES = 0.005  # about 500 m


class HashTable:
    """Hash table with separate chaining. Each entry is [key, count]."""

    def __init__(self, capacity=64):
        self.capacity = capacity
        self.size = 0
        self.buckets = [[] for _ in range(capacity)]

    def _index(self, key):
        row, column = key
        return (row * 31337 + column) % self.capacity

    def add(self, key):
        bucket = self.buckets[self._index(key)]
        for entry in bucket:
            if entry[0] == key:
                entry[1] += 1
                return
        bucket.append([key, 1])
        self.size += 1
        if self.size > self.capacity * 0.75:
            self._grow()

    def _grow(self):
        """Double the number of buckets to keep the chains short."""
        old_buckets = self.buckets
        self.capacity *= 2
        self.buckets = [[] for _ in range(self.capacity)]
        for bucket in old_buckets:
            for entry in bucket:
                self.buckets[self._index(entry[0])].append(entry)

    def entries(self):
        for bucket in self.buckets:
            for entry in bucket:
                yield entry


def merge_sort(entries):
    """Sort [key, count] entries from the largest count to the smallest."""
    if len(entries) <= 1:
        return entries

    middle = len(entries) // 2
    left = merge_sort(entries[:middle])
    right = merge_sort(entries[middle:])

    merged = []
    i = j = 0
    while i < len(left) and j < len(right):
        if left[i][1] >= right[j][1]:
            merged.append(left[i])
            i += 1
        else:
            merged.append(right[j])
            j += 1
    while i < len(left):
        merged.append(left[i])
        i += 1
    while j < len(right):
        merged.append(right[j])
        j += 1
    return merged


def top_zones(points, k=10):
    """points is an iterable of (latitude, longitude). Returns the k busiest squares."""
    table = HashTable()
    for latitude, longitude in points:
        key = (int(latitude // CELL_DEGREES), int(longitude // CELL_DEGREES))
        table.add(key)

    ranked = merge_sort(list(table.entries()))

    return [
        {
            # centre of the square
            "latitude": round((row + 0.5) * CELL_DEGREES, 4),
            "longitude": round((column + 0.5) * CELL_DEGREES, 4),
            "trips": count,
        }
        for (row, column), count in ranked[:k]
    ]