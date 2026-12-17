// Home page
(function () {
  const map = MapView.create(document.getElementById("map"));
  let zoneLayer;
  const period = Filters.period(update);
  MapView.explorable(map, period);

  function update() {
    map?.clearArea();
    load(async () => {
      const [summary, weekday, durations, recent, zones, hourly] = await Promise.all([
        Api.get("/api/summary", period()),
        Api.get("/api/weekday", period()),
        Api.get("/api/durations", period()),
        Api.get("/api/trips", { ...period(), sort: "time", order: "desc", per_page: 4 }),
        Api.get("/api/top-zones", { ...period(), k: 30 }),
        Api.get("/api/hourly", period()),
      ]);
      showStats(document.getElementById("stats"), [
        [Format.short(summary.total_trips), "Total trips", "🚕"],
        [`${summary.avg_duration_min ?? "-"} min`, "Average duration", "⏱️"],
        [Format.km(summary.avg_distance_km), "Average distance", "📍"],
        [summary.avg_passengers ?? "-", "Average passengers", "👥"],
      ]);
      const top = (rows, key) => rows.reduce((best, r) => (r[key] > best[key] ? r : best), rows[0]);
      const facts = rows_ => document.getElementById("facts").replaceChildren(...rows_.map(([title, value, note]) =>
        el("div", { class: "fact" }, [el("span", {}, title), el("strong", {}, value), el("small", {}, note)])));
      if (hourly.length) {
        const hour = top(hourly, "trips"), day = top(weekday, "trips"), slow = hourly.reduce((a, r) => (r.avg_speed_kmh < a.avg_speed_kmh ? r : a));
        facts([
          ["Busiest hour", Format.hour(hour.hour), `${Format.number(hour.trips)} trips`],
          ["Busiest day", day.day, `${Format.number(day.trips)} trips`],
          ["Slowest traffic", Format.hour(slow.hour), `${slow.avg_speed_kmh} km/h on average`],
        ]);
      } else facts([]);
      Charts.line(document.getElementById("weekday"), DAYS.map((day) => ({
        label: day.slice(0, 3), value: weekday.find((r) => r.day === day)?.trips || 0 })));
      Charts.donut(document.getElementById("durations"),
        ["Under 5 min", "5-10 min", "10-15 min", "15 min or more"].map((band) => ({
          label: band, value: durations.find((r) => r.band === band)?.trips || 0 })));
      Table.render(document.getElementById("recent"), [
        { label: "Trip ID", value: (t) => t.trip_id },
        { label: "Duration", value: (t) => Format.minutes(t.trip_duration) },
        { label: "Pickup time", value: (t) => t.pickup_datetime.slice(5, 16) },
      ], recent.trips, { onRow: (t) => (location.href = "trip-explorer.html?trip_id=" + t.trip_id) });
      if (map) {
        zoneLayer?.remove();
        zoneLayer = MapView.zones(zones, "#0e9f99", "Pickups").addTo(map);
      }
    });
  }
  update();
})();
