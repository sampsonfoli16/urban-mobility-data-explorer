// Map of the busiest pickup and drop-off areas
(function () {
  const map = MapView.create(document.getElementById("map"));
  let layers = [];
  const period = Filters.period(update);
  MapView.explorable(map, period);
  const checked = (id) => document.getElementById(id).checked;

  function update() {
    map?.clearArea();
    load(async () => {
      const k = document.getElementById("k").value;
      const pickups = await Api.get("/api/top-zones", { ...period(), k });
      const dropoffs = checked("dropoffs") ? await Api.get("/api/top-zones", { ...period(), k, type: "dropoff" }) : [];
      const hotspots = checked("clusters") ? await Api.get("/api/clusters", period()) : [];
      Table.render(document.getElementById("zones"), [
        { label: "#", value: (z) => z.rank },
        { label: "Area centre", value: (z) => `${z.latitude}, ${z.longitude}` },
        { label: "Pickups", value: (z) => Format.number(z.trips) },
      ], pickups.slice(0, 10).map((z, i) => ({ ...z, rank: i + 1 })),
      { onRow: (z) => map?.explore({ lat: z.latitude, lng: z.longitude }) });
      if (!map) return;
      layers.forEach((layer) => layer.remove());
      layers = [];
      if (checked("dropoffs")) layers.push(MapView.zones(dropoffs, "#f2785c", "Drop-offs").addTo(map));
      if (checked("pickups")) layers.push(MapView.zones(pickups, "#0e9f99", "Pickups").addTo(map));
      // a ring for each hotspot; bigger ring, bigger share of pickups
      const all = hotspots.reduce((sum, c) => sum + c.trips, 0);
      if (hotspots.length) layers.push(L.layerGroup(hotspots.map((c) =>
        L.circle([c.latitude, c.longitude], { radius: 400 + 2000 * c.trips / all, color: "#f59e0b", weight: 3, fillOpacity: 0.15 })
          .bindTooltip(`Hotspot: ${Format.percent(c.trips, all)} of pickups`))).addTo(map));
    });
  }

  ["pickups", "dropoffs", "clusters", "k"].forEach((id) => document.getElementById(id).addEventListener("change", update));
  document.getElementById("full").addEventListener("click", () => document.getElementById("map").requestFullscreen());
  update();
})();
