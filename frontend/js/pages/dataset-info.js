// Dataset description, cleaning results and totals
(function () {
  setupTabs();
  let page = 1;
  const reason = document.getElementById("reason");
  const readable = (text) => text.replaceAll("_", " ");

  // the list of rejected trips
  function showRejected() {
    load(async () => {
      const data = await Api.get("/api/excluded", { reason: reason.value, page });
      Table.render(document.getElementById("rejected"), [
        { label: "Trip ID", value: (t) => t.trip_id },
        { label: "Vendor", value: (t) => t.vendor_name || "-" },
        { label: "Pickup time", value: (t) => t.pickup_datetime },
        { label: "Passengers", value: (t) => t.passenger_count },
        { label: "Duration (s)", value: (t) => t.trip_duration },
        { label: "Why it was removed", value: (t) => readable(t.reason) },
      ], data.trips);
      document.getElementById("count").textContent =
        `Page ${page} of ${Format.number(Math.max(1, Math.ceil(data.total / 10)))} (${Format.number(data.total)} rows)`;
      document.getElementById("prev").disabled = page === 1;
      document.getElementById("next").disabled = page * 10 >= data.total;
    });
  }
  reason.addEventListener("change", () => { page = 1; showRejected(); });
  document.getElementById("prev").addEventListener("click", () => { page -= 1; showRejected(); });
  document.getElementById("next").addEventListener("click", () => { page += 1; showRejected(); });
  showRejected();

  load(async () => {
    const [quality, summary] = await Promise.all([Api.get("/api/data-quality"), Api.get("/api/summary")]);
    const rows = Object.entries(quality.excluded).map(([reason, count]) => ({ reason, count }));
    Table.render(document.getElementById("excluded"), [
      { label: "Reason", value: (r) => r.reason.replaceAll("_", " ") },
      { label: "Rows", value: (r) => Format.number(r.count) },
    ], rows);
    reason.append(...rows.map((r) => el("option", { value: r.reason }, readable(r.reason))));
    const removed = rows.reduce((sum, r) => sum + r.count, 0);
    showStats(document.getElementById("stats"), [
      [Format.number(quality.kept + removed), "Raw rows", "🗂️"],
      [Format.number(quality.kept), "Clean trips", "✅"],
      [Format.number(removed), "Rows removed", "🧹"],
      [`${summary.avg_speed_kmh} km/h`, "Average speed", "🚦"],
    ]);
  });
})();
