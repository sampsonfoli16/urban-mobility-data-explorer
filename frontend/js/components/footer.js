// Draws the footer on every page
(function () {
  const column = (title, links) => el("nav", { "aria-label": title }, [el("h3", {}, title),
    ...links.map(([text, href]) => el("a", { href }, text))]);

  document.getElementById("footer").append(
    el("div", { class: "foot-about" }, [
      el("div", { class: "brand" }, [el("img", { src: "../assets/logo.jpeg", alt: "" }), "CITYPULSE"]),
      el("p", {}, "Smarter cities. A more connected New York.")]),
    column("Explore", [["Overview", "index.html"], ["Trip Explorer", "trip-explorer.html"],
      ["Time Analysis", "time-analysis.html"], ["Location Analysis", "location-analysis.html"],
      ["Data Insights", "data-insights.html"]]),
    column("Project", [["About the data", "dataset-info.html"], ["Contact", "https://form.jotform.com/263506167392057"], ["GitHub", CONFIG.REPO_URL]]),
    el("div", {}, [el("h3", {}, "The data"),
      el("p", {}, "New York City taxi trips, January to June 2016."),
      el("p", {}, "Distances are straight lines between pickup and drop-off.")]));
})();