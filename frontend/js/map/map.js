// Map settings and drawing (uses Leaflet; needs an internet connection)
(function () {
  const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/";
  const layer = (path, attribution) => L.tileLayer(ESRI + path + "/MapServer/tile/{z}/{y}/{x}", { attribution });

  const CELL = 0.005; // same 500 m squares as backend/algorithms/top_zones.py

  window.MapView = {
    // Click the map: zoom to that square and show figures for trips picked up there
    explorable(map, period) {
      if (!map) return;
      let square, popup, home, latest = 0;
      // forget the chosen square without moving the map
      const drop = () => { latest += 1; square?.remove(); popup?.off("remove"); popup?.remove(); };
      // and go back to the view from before the first click
      map.clearArea = () => {
        drop();
        if (home) map.flyTo(home.center, home.zoom, { duration: 0.8 });
        home = null;
      };
      const zoomOut = () => el("button", { type: "button", onclick: (e) => { e.stopPropagation(); map.clearArea(); } }, "Zoom out");
      map.explore = async ({ lat, lng }) => {
        const south = Math.floor(lat / CELL) * CELL, west = Math.floor(lng / CELL) * CELL;
        const bounds = L.latLngBounds([south, west], [south + CELL, west + CELL]);
        drop();
        home ??= { center: map.getCenter(), zoom: map.getZoom() };
        const request = latest;
        square = L.rectangle(bounds, { color: "#f2785c", weight: 3, fill: false, interactive: false }).addTo(map);
        // aim a little above the square, so the popup over it fits inside short maps
        const lift = L.point(0, Math.min(100, map.getSize().y * 0.3));
        map.flyTo(map.unproject(map.project(bounds.getCenter(), 16).subtract(lift), 16), 16, { duration: 0.8 });
        popup = L.popup({ closeOnClick: false, autoPan: false }).setLatLng(bounds.getCenter()).setContent("Loading this area...").openOn(map);
        popup.on("remove", () => map.clearArea()); // the × button also zooms out
        const area = { ...period(),
          min_lat: south.toFixed(7), max_lat: (south + CELL - 5e-7).toFixed(7),
          min_lon: west.toFixed(7), max_lon: (west + CELL - 5e-7).toFixed(7) };
        try {
          const [summary, hourly] = await Promise.all([Api.get("/api/summary", area), Api.get("/api/hourly", area)]);
          if (request !== latest) return; // another square was clicked meanwhile
          if (!summary.total_trips) return popup.setContent(el("div", {}, ["No pickups in this area for this period. ", zoomOut()]));
          const busiest = hourly.reduce((best, r) => (r.trips > best.trips ? r : best));
          const rows = [["Pickups", Format.number(summary.total_trips)],
            ["Average distance", Format.km(summary.avg_distance_km)],
            ["Average duration", `${summary.avg_duration_min} min`],
            ["Average speed", `${summary.avg_speed_kmh} km/h`],
            ["Average passengers", summary.avg_passengers],
            ["Busiest hour", Format.hour(busiest.hour)]];
          popup.setContent(el("div", {}, [el("strong", {}, "This 500 m area"),
            el("table", {}, rows.map(([name, value]) => el("tr", {}, [el("td", {}, name), el("td", {}, String(value))]))), zoomOut()]));
        } catch (error) {
          if (request === latest) popup.setContent(`Could not load this area: ${error.message}`);
        }
      };
      map.on("click", (e) => map.explore(e.latlng));
    },

    create(box) {
      if (!window.L) {
        box.textContent = "The map needs an internet connection.";
        return null;
      }
      const map = L.map(box).setView([40.752, -73.978], 12);
      const streets = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        { attribution: "© OpenStreetMap contributors" });
      const satellite = layer("World_Imagery", "Imagery © Esri");
      const hybrid = L.layerGroup([layer("World_Imagery", "Imagery © Esri"),
        layer("Reference/World_Boundaries_and_Places", "© Esri")]);
      streets.addTo(map);
      L.control.layers({ Map: streets, Satellite: satellite, Hybrid: hybrid }, null, { collapsed: false }).addTo(map);
      return map;
    },

    // One circle per busy area; bigger means more trips
    zones(zones, colour, name) {
      const max = Math.max(1, ...zones.map((z) => z.trips));
      return L.layerGroup(zones.map((z) =>
        L.circleMarker([z.latitude, z.longitude], { radius: 4 + 16 * Math.sqrt(z.trips / max),
          color: "#fff", weight: 1, fillColor: colour, fillOpacity: 0.8 })
          .bindTooltip(`${name}: ${Format.number(z.trips)}`)
          // a circle click means its own square, wherever on the circle it lands
          .on("click", (e) => {
            const map = e.target._map;
            if (!map.explore) return;
            L.DomEvent.stopPropagation(e);
            map.explore(e.target.getLatLng());
          })));
    },
  };
})();
