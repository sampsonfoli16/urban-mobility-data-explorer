// Bar, line, donut and heatmap charts drawn with plain SVG and HTML
(function () {
  const tip = el("div", { class: "tooltip" });
  document.body.append(tip);
  const hover = (node, text) => {
    node.addEventListener("mousemove", (e) => {
      tip.textContent = text;
      tip.style.display = "block";
      tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + "px";
      tip.style.top = e.clientY - 34 + "px";
    });
    node.addEventListener("mouseleave", () => (tip.style.display = "none"));
    return node;
  };

  // The same numbers as a table, for people who cannot read the chart
  const dataTable = (items) => el("details", {}, [el("summary", {}, "View as table"),
    el("table", {}, items.map((i) => el("tr", {}, [el("td", {}, i.label), el("td", {}, Format.number(i.value))])))]);

  // Grid lines and axis numbers shared by bar and line charts
  function frame(items) {
    const { width, height, left, bottom } = CHART;
    const top = Math.max(1, ...items.map((i) => i.value)) * 1.08;
    const svg = el("svg", { viewBox: `0 0 ${width} ${height}`, role: "img" });
    const y = (value) => (height - bottom) - (value / top) * (height - bottom - 8);
    [0, 0.5, 1].forEach((part) => {
      const value = top * part / 1.08;
      svg.append(el("line", { class: "gridline", x1: left, x2: width, y1: y(value), y2: y(value) }),
        el("text", { x: left - 6, y: y(value) + 4, "text-anchor": "end" }, Format.short(value)));
    });
    return { svg, y, step: (width - left) / items.length, base: height - bottom };
  }
  const label = (svg, text, x) => svg.append(el("text", { x, y: CHART.height - 6, "text-anchor": "middle" }, text));

  window.Charts = {
    bar(box, items, unit = "trips") {
      const { svg, y, step, base } = frame(items);
      items.forEach((item, i) => {
        const x = CHART.left + i * step + 1, w = Math.max(2, Math.min(step - 3, 46));
        const mid = CHART.left + i * step + step / 2, l = mid - w / 2;
        const h = base - y(item.value), r = Math.min(4, h, w / 2);
        const bar = el("path", { class: "bar", style: `fill:${CHART.main};animation-delay:${i * 35}ms`, d:
          `M${l} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` });
        svg.append(hover(bar, `${item.label}: ${Format.number(item.value)} ${unit}`));
        if (items.length <= 12 || i % 3 === 0) label(svg, item.label, mid);
      });
      box.replaceChildren(svg, dataTable(items));
    },

    line(box, items, unit = "trips") {
      const { svg, y, step, base } = frame(items);
      const points = items.map((item, i) => [CHART.left + step * (i + 0.5), y(item.value)]);
      const path = points.map((p) => p.join(",")).join(" ");
      svg.append(el("polygon", { class: "area", style: `fill:${CHART.main}`, opacity: ".12",
        points: `${points[0][0]},${base} ${path} ${points[points.length - 1][0]},${base}` }),
        el("polyline", { class: "line", pathLength: 1, points: path, fill: "none", style: `stroke:${CHART.main}`, "stroke-width": 2 }));
      points.forEach(([cx, cy], i) => {
        svg.append(el("circle", { class: "dot", cx, cy, r: 4, style: `fill:${CHART.main};animation-delay:${200 + (1200 * i) / points.length}ms` }));
        svg.append(hover(el("circle", { cx, cy, r: 14, fill: "transparent" }),
          `${items[i].label}: ${Format.number(items[i].value)} ${unit}`));
        label(svg, items[i].label, cx);
      });
      box.replaceChildren(svg, dataTable(items));
    },

    donut(box, items) {
      const total = items.reduce((sum, i) => sum + i.value, 0);
      const svg = el("svg", { viewBox: "0 0 42 42", role: "img" });
      let used = 0;
      items.forEach((item, i) => {
        const share = total ? (100 * item.value) / total : 0;
        svg.append(hover(el("circle", { class: "slice", cx: 21, cy: 21, r: 15.915, fill: "none",
          style: `stroke:${CHART.bands[i]}`, "stroke-width": 8,
          "stroke-dasharray": `${Math.max(0, share - 0.5)} ${100 - Math.max(0, share - 0.5)}`,
          "stroke-dashoffset": 25 - used }), `${item.label}: ${Format.number(item.value)} trips`));
        used += share;
      });
      const legend = el("ul", { class: "legend" }, items.map((item, i) =>
        el("li", {}, [el("i", { style: `background:${CHART.bands[i]}` }),
          `${item.label}: ${Format.percent(item.value, total)}`])));
      box.replaceChildren(el("div", { class: "donut-wrap" }, [svg, legend]), dataTable(items));
    },

    // rows: {day, hour, trips}; five colour steps from quiet to busy
    heatmap(box, rows) {
      const max = Math.max(1, ...rows.map((r) => r.trips));
      const size = Math.ceil(max / 5); // trips covered by one colour
      const level = (trips) => Math.max(1, Math.ceil(trips / size));
      const count = new Map(rows.map((r) => [r.day + r.hour, r.trips]));
      const hours = [...Array(24).keys()];
      const head = el("tr", {}, [el("th"), ...hours.map((h) => el("th", {}, h % 3 ? "" : Format.hour(h)))]);
      const body = DAYS.map((day) => el("tr", {}, [el("th", {}, day.slice(0, 3)),
        ...hours.map((h) => {
          const trips = count.get(day + h) || 0;
          return hover(el("td", { class: "heat" + level(trips) }), `${day} ${Format.hour(h)}: ${Format.number(trips)} trips`);
        })]));
      const names = ["Very quiet", "Quiet", "Medium", "Busy", "Busiest"];
      const key = el("ul", { class: "heat-key" }, names.map((name, i) => el("li", {}, [el("i", { class: "heat" + (i + 1) }),
        `${name}: ${Format.number(i * size + (i ? 1 : 0))} - ${Format.number(Math.min((i + 1) * size, max))}`])));
      box.replaceChildren(el("div", { class: "table-wrap" }, el("table", { class: "heat" }, [head, ...body])), key);
    },
  };
})();