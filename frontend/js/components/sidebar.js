// Draws the sidebar and the top search bar on every page
(function () {
  const pages = [
    ["index.html", "Overview", "M3 11l9-8 9 8M5 10v10h14V10"],
    ["trip-explorer.html", "Trip Explorer", "M10 4a6 6 0 100 12 6 6 0 000-12zM15 15l5 5"],
    ["time-analysis.html", "Time Analysis", "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2"],
    ["location-analysis.html", "Location Analysis", "M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 8v4"],
    ["data-insights.html", "Data Insights", "M4 20V10M10 20V4M16 20v-7M2 20h20"],
    ["dataset-info.html", "Dataset Info", "M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7v1"],
  ];
  const current = location.pathname.split("/").pop() || "index.html";
  const links = pages.map(([file, name, icon]) =>
    el("a", { href: file, class: file === current ? "active" : "" },
      [el("svg", { viewBox: "0 0 24 24" }, el("path", { d: icon })), name]));

  document.getElementById("sidebar").append(
    el("div", { class: "brand" }, [el("img", { src: "../assets/logo.jpeg", alt: "" }), "CITYPULSE",
      el("small", {}, "Urban Mobility Analytics")]),
    el("button", { class: "menu-button", "aria-label": "Open menu", "aria-expanded": "false",
      onclick: () => setMenu(!document.getElementById("sidebar").classList.contains("open")) }, "☰"),
    el("nav", {}, links),
    el("img", { class: "skyline", src: "../assets/skyline.jpeg", alt: "" }));

  // open or close the slide-in menu on small screens
  function setMenu(open) {
    const sidebar = document.getElementById("sidebar");
    const button = sidebar.querySelector(".menu-button");
    sidebar.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "✕" : "☰";
  }
  // tapping the shaded area or pressing Escape closes it
  document.getElementById("sidebar").addEventListener("click", (event) => {
    if (event.target.id === "sidebar") setMenu(false);
  });
  document.addEventListener("keydown", (event) => event.key === "Escape" && setMenu(false));

  const search = el("input", { placeholder: "Search by trip ID, e.g. id2875421", "aria-label": "Trip ID" });
  const form = el("form", {
    onsubmit: (event) => {
      event.preventDefault();
      location.href = "trip-explorer.html?trip_id=" + encodeURIComponent(search.value.trim());
    },
  }, search);
  document.getElementById("topbar").append(form);

  // one dropdown for light, dark or warm mode
  const mode = el("select", {}, ["light", "dark", "warm"].map((name) =>
    el("option", { value: name }, name[0].toUpperCase() + name.slice(1) + " mode")));
  mode.value = document.documentElement.dataset.theme;
  mode.addEventListener("change", () => setTheme(mode.value));
  document.querySelector("#sidebar nav").append(
    el("label", { class: "modes" }, [el("span", { class: "muted" }, "Appearance"), mode]));

  // hide the menu on large screens; the top bar then shows where you are
  const here = (pages.find(([file]) => file === current) || pages[0])[1];
  const setHidden = (hidden) => {
    document.body.classList.toggle("menu-hidden", hidden);
    localStorage.menuHidden = hidden ? "yes" : "";
    dispatchEvent(new Event("resize")); // lets the maps fill the new width
  };
  document.querySelector("#sidebar nav").before(
    el("button", { type: "button", class: "hide-menu", onclick: () => setHidden(true) }, "« Hide menu"));
  document.getElementById("topbar").prepend(
    el("button", { type: "button", class: "show-menu", title: "Show menu", onclick: () => setHidden(false) }, "☰ " + here),
    el("span", { class: "here" }, here));
  document.body.classList.toggle("menu-hidden", localStorage.menuHidden === "yes");

  // New York photo that moves while data is loading
  document.querySelector(".content").prepend(
    el("div", { class: "city-loader", role: "status" }, el("span", {}, "Loading New York trips...")));

  if (CONFIG.USE_SAMPLE) {
    document.querySelector(".content").prepend(
      el("div", { class: "banner" }, "Sample data mode: filters do not change these figures."));
  }
})();