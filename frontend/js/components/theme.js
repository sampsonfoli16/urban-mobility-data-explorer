// Light, dark and warm modes; the choice is remembered
(function () {
  const asked = new URLSearchParams(location.search).get("theme");
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = asked || localStorage.theme || system;
  window.setTheme = (mode) => (document.documentElement.dataset.theme = localStorage.theme = mode);

  // show the page outline until the first data arrives
  document.documentElement.classList.add("loading");
  setTimeout(() => document.documentElement.classList.remove("loading"), 15000);
})();