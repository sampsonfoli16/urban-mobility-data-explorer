// Filterable, sortable list of trips with a detail view
(function () {
  const startId = new URLSearchParams(location.search).get("trip_id") || "";
  const state = { page: 1, sort: "time", order: "desc", filters: startId ? { trip_id: startId } : {} };
  const perPage = 10;
  const map = MapView.create(document.getElementById("map"));
  let route;
  let shown = [];
  const period = Filters.period(() => { state.page = 1; update(); });

  Filters.bar(document.getElementById("filters"), [
    { name: "vendor", label: "All vendors", options: [["1", "Vendor 1"], ["2", "Vendor 2"]] },
    { name: "passengers", label: "All passengers", options: [1, 2, 3, 4, 5, 6].map((n) => [n, `${n} passenger(s)`]) },
    { name: "date", label: "Trip date", type: "date" },
    { name: "min_minutes", label: "Min minutes" },
    { name: "max_minutes", label: "Max minutes" },
    { name: "min_distance", label: "Min km" },
    { name: "max_distance", label: "Max km" },
  ], (values) => {
    // the form asks for minutes; the API expects seconds
    const { date, min_minutes, max_minutes, ...filters } = values;
    // one day: it starts and ends on the chosen date
    if (date) filters.date_from = filters.date_to = date;
    if (min_minutes) filters.min_duration = Math.round(min_minutes * 60);
    if (max_minutes) filters.max_duration = Math.round(max_minutes * 60);
    state.filters = filters;
    state.page = 1;
    update();
  });

  function showDetails(trip) {
    load(async () => {
      const t = await Api.get("/api/trips/" + trip.trip_id);
      const from = [t.pickup_latitude, t.pickup_longitude], to = [t.dropoff_latitude, t.dropoff_longitude];
      const rows = [["Trip ID", t.trip_id], ["Vendor", t.vendor_name], ["Picked up", t.pickup_datetime],
        ["Dropped off", t.dropoff_datetime], ["Pickup location", from.join(", ")], ["Drop-off location", to.join(", ")],
        ["Duration", Format.minutes(t.trip_duration)], ["Straight-line distance", Format.km(t.distance_km)],
        ["Average speed", t.speed_kmh + " km/h"], ["Passengers", t.passenger_count]];
      document.getElementById("details").replaceChildren(el("table", {}, rows.map(([name, value]) =>
        el("tr", {}, [el("th", {}, name), el("td", {}, String(value))]))));
      if (map) {
        route?.remove();
        route = L.layerGroup([L.polyline([from, to], { color: CHART_ROUTE, dashArray: "6 6" }),
          L.circleMarker(from, { color: "#08263a", radius: 7, fillOpacity: 1 }).bindTooltip("Pickup"),
          L.circleMarker(to, { color: "#f2785c", radius: 7, fillOpacity: 1 }).bindTooltip("Drop-off")]).addTo(map);
        map.fitBounds([from, to], { padding: [40, 40] });
      }
    });
  }
  const CHART_ROUTE = "#0e9f99";

  function update() {
    load(async () => {
      const params = { ...period(), ...state.filters, sort: state.sort, order: state.order,
        page: state.page, per_page: perPage };
      // a search by ID should find the trip whatever period is selected
      if (params.trip_id) { delete params.date_from; delete params.date_to; }
      const data = await Api.get("/api/trips", params);
      Table.render(document.getElementById("trips"), [
        { label: "Trip ID", value: (t) => t.trip_id },
        { label: "Pickup time", sort: "time", value: (t) => t.pickup_datetime.slice(0, 16) },
        { label: "Drop-off time", value: (t) => t.dropoff_datetime.slice(0, 16) },
        { label: "Passengers", value: (t) => t.passenger_count },
        { label: "Duration", sort: "duration", value: (t) => Format.minutes(t.trip_duration) },
        { label: "Distance", sort: "distance", value: (t) => Format.km(t.distance_km) },
        { label: "Speed (km/h)", sort: "speed", value: (t) => t.speed_kmh },
      ], data.trips, {
        onRow: showDetails, sort: state.sort, order: state.order,
        onSort: (column) => {
          state.order = state.sort === column && state.order === "desc" ? "asc" : "desc";
          state.sort = column;
          state.page = 1;
          update();
        },
      });
      shown = data.trips;
      const first = data.total ? (state.page - 1) * perPage + 1 : 0;
      document.getElementById("count").textContent =
        `Showing ${first}-${Math.min(state.page * perPage, data.total)} of ${Format.number(data.total)}`;
      document.getElementById("prev").disabled = state.page === 1;
      document.getElementById("next").disabled = state.page * perPage >= data.total;
      if (startId && data.trips.length === 1) showDetails(data.trips[0]);
    });
  }

  document.getElementById("download").addEventListener("click", () => {
    if (!shown.length) return;
    const lines = [Object.keys(shown[0]), ...shown.map((trip) => Object.values(trip))].map((row) => row.join(","));
    const link = el("a", { href: URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })), download: "trips.csv" });
    link.click();
    URL.revokeObjectURL(link.href);
  });
  document.getElementById("prev").addEventListener("click", () => { state.page -= 1; update(); });
  document.getElementById("next").addEventListener("click", () => { state.page += 1; update(); });
  update();
})();
