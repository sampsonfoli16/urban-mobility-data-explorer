// Trips by hour, by day and as a heatmap
(function () {
  setupTabs();
  const period = Filters.period(update);

  // the three hours in a row with the most trips
  window.peakWindow = function (trips) {
    let best = { start: 0, total: 0 };
    for (let start = 0; start <= 21; start++) {
      const total = trips[start] + trips[start + 1] + trips[start + 2];
      if (total > best.total) best = { start, total };
    }
    return best;
  };

  function update() {
    load(async () => {
      const [hourly, weekday, heat] = await Promise.all([
        Api.get("/api/hourly", period()), Api.get("/api/weekday", period()), Api.get("/api/heatmap", period())]);
      const byHour = [...Array(24).keys()].map((h) => hourly.find((r) => r.hour === h) || { trips: 0, avg_speed_kmh: 0 });
      const trips = byHour.map((r) => r.trips);
      Charts.bar(document.getElementById("hours"), trips.map((value, h) => ({ label: Format.hour(h), value })));
      Charts.line(document.getElementById("speed"),
        byHour.map((r, h) => ({ label: h % 3 ? "" : Format.hour(h), value: r.avg_speed_kmh })), "km/h");
      Charts.bar(document.getElementById("days"), DAYS.map((day) => ({
        label: day.slice(0, 3), value: weekday.find((r) => r.day === day)?.trips || 0 })));
      Charts.heatmap(document.getElementById("heatmap"), heat);
      const peak = peakWindow(trips);
      const all = trips.reduce((a, b) => a + b, 0);
      document.getElementById("peak").replaceChildren(el("span", {}, "Busiest three hours"),
        el("strong", {}, `${Format.hour(peak.start)} - ${Format.hour(peak.start + 3)}`),
        el("span", {}, `${Format.percent(peak.total, all)} of all trips`));
    });
  }
  update();
})();
