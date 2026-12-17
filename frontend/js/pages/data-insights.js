// Three findings, worked out from the data each time
(function () {
  const period = Filters.period(update);
  const set = (id, text) => (document.getElementById(id).textContent = text);

  function update() {
    load(async () => {
      const [hourly, durations, zones] = await Promise.all([
        Api.get("/api/hourly", period()), Api.get("/api/durations", period()), Api.get("/api/top-zones", { ...period(), k: 8 })]);
      const trips = [...Array(24).keys()].map((h) => hourly.find((r) => r.hour === h)?.trips || 0);
      const all = trips.reduce((a, b) => a + b, 0);

      let start = 0;
      for (let h = 1; h <= 21; h++) {
        if (trips[h] + trips[h + 1] + trips[h + 2] > trips[start] + trips[start + 1] + trips[start + 2]) start = h;
      }
      const inPeak = trips[start] + trips[start + 1] + trips[start + 2];
      Charts.line(document.getElementById("chart1"),
        trips.map((value, h) => ({ label: h % 3 ? "" : Format.hour(h), value })));
      set("title1", "1. When demand peaks");
      set("text1", `The busiest three hours are ${Format.hour(start)} to ${Format.hour(start + 3)}, with ${Format.percent(inPeak, all)} of all trips.`);

      const bands = ["Under 5 min", "5-10 min", "10-15 min", "15 min or more"].map((band) => ({
        label: band, value: durations.find((r) => r.band === band)?.trips || 0 }));
      Charts.donut(document.getElementById("chart2"), bands);
      set("title2", "2. How long trips take");
      set("text2", `${Format.percent(bands[0].value + bands[1].value, all)} of trips take under 10 minutes.`);

      Charts.bar(document.getElementById("chart3"), zones.map((z, i) => ({ label: "#" + (i + 1), value: z.trips })));
      set("title3", "3. Where trips start");
      set("text3", zones.length
        ? `The busiest 500 m square (near ${zones[0].latitude}, ${zones[0].longitude}) has ${Format.number(zones[0].trips)} pickups. The top ${zones.length} squares hold ${Format.percent(zones.reduce((s, z) => s + z.trips, 0), all)} of all trips.`
        : "No trips in this period.");
    });
  }
  update();
})();
