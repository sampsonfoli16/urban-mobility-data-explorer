// Small helpers for building the page and formatting values
window.el = function (tag, attrs = {}, children = []) {
  const svgTags = ["svg", "path", "rect", "line", "circle", "text", "polyline", "polygon"];
  const node = svgTags.includes(tag)
    ? document.createElementNS("http://www.w3.org/2000/svg", tag)
    : document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  });
  [].concat(children).forEach((child) => node.append(child));
  return node;
};

window.DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

window.Format = {
  number: (n) => (n ?? 0).toLocaleString("en-US"),
  short: (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(Math.round(n))),
  hour: (h) => `${h % 12 || 12}${h % 24 < 12 ? "AM" : "PM"}`,
  minutes: (seconds) => (seconds / 60).toFixed(1) + " min",
  km: (n) => (n == null ? "-" : n.toFixed(1) + " km"),
  percent: (part, whole) => (whole ? Math.round((100 * part) / whole) : 0) + "%",
};

// Run a page's loading code and show any error instead of a blank page
let pending = 0;
window.load = async function (work) {
  pending += 1;
  // only slow requests show the outline, so quick ones do not flicker
  const timer = setTimeout(() => document.documentElement.classList.add("loading"), 250);
  try {
    await work();
  } catch (error) {
    document.querySelector(".content").prepend(
      el("div", { class: "banner" }, `Could not load data: ${error.message}. Is the server running?`));
  } finally {
    clearTimeout(timer);
    pending -= 1;
    if (!pending) document.documentElement.classList.remove("loading");
  }
};

// Tab buttons show the panel with the same name
window.setupTabs = function () {
  const buttons = document.querySelectorAll("#tabs button");
  buttons.forEach((button) => button.addEventListener("click", () => {
    buttons.forEach((b) => b.classList.toggle("active", b === button));
    document.querySelectorAll("[data-panel]").forEach((panel) =>
      (panel.hidden = panel.dataset.panel !== button.dataset.tab));
  }));
  // a link such as dataset-info.html?tab=cleaning opens that tab
  const asked = new URLSearchParams(location.search).get("tab");
  buttons.forEach((button) => button.dataset.tab === asked && button.click());
};

// Row of headline numbers
window.showStats = function (box, items) {
  box.classList.remove("card");
  box.replaceChildren(...items.map(([value, name, icon]) =>
    el("div", { class: "stat" }, [el("b", { "aria-hidden": "true" }, icon), el("strong", {}, value),
      el("span", { class: "muted" }, name)])));
  box.querySelectorAll("strong").forEach(countUp);
};

// Make a headline number climb from zero to its value
window.countUp = function (node) {
  const text = node.textContent;
  const match = text.match(/^[\d,.]+/);
  if (!match || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = Number(match[0].replaceAll(",", ""));
  const decimals = (match[0].split(".")[1] || "").length;
  const start = performance.now();
  (function step(now) {
    const progress = Math.min(1, Math.max(0, (now - start) / 900));
    const value = target * (1 - (1 - progress) ** 3);
    node.textContent = progress === 1 ? text : value.toLocaleString("en-US",
      { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + text.slice(match[0].length);
    if (progress < 1) requestAnimationFrame(step);
  })(start);
};