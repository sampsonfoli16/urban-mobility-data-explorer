// The period picker in the top bar, and the filter row used on pages
window.Filters = {
  periods: {
    "All data (Jan - Jun 2016)": {},
    "June 2016 (last 30 days)": { date_from: "2016-06-01", date_to: "2016-06-30" },
    "March 2016": { date_from: "2016-03-01", date_to: "2016-03-31" },
    "January 2016": { date_from: "2016-01-01", date_to: "2016-01-31" },
  },

  // Adds the picker to the top bar; the choice is kept between pages
  period(onChange) {
    const select = el("select", { "aria-label": "Period" },
      Object.keys(this.periods).map((name) => el("option", {}, name)));
    select.value = this.periods[sessionStorage.period] ? sessionStorage.period : Object.keys(this.periods)[0];
    select.addEventListener("change", () => {
      sessionStorage.period = select.value;
      onChange();
    });
    document.getElementById("topbar").append(
      el("label", { class: "period" }, ["Show trips from", select]));
    return () => this.periods[select.value];
  },

  // fields: {name, label, type} or {name, label, options: [[value, text]]}
  bar(box, fields, onApply) {
    const inputs = fields.map((field) => field.options
      ? el("select", { name: field.name, "aria-label": field.label },
          [["", field.label], ...field.options].map(([value, text]) => el("option", { value }, text)))
      : el("input", { name: field.name, type: field.type || "number", placeholder: field.label,
          "aria-label": field.label, title: field.label, ...(field.type === "date" ? { min: "2016-01-01", max: "2016-06-30" } : { min: "0", step: "any" }) }));
    // an empty date box shows no hint, so give it a visible name
    const boxes = inputs.map((input) => input.type === "date"
      ? el("label", { class: "date-filter" }, [input.title, input]) : input);
    const form = el("form", { class: "filters" }, [...boxes,
      el("button", { class: "primary" }, "Apply Filters"),
      el("button", { type: "reset" }, "Clear")]);
    const values = () => Object.fromEntries(new FormData(form));
    form.addEventListener("submit", (e) => { e.preventDefault(); onApply(values()); });
    form.addEventListener("reset", () => setTimeout(() => onApply(values())));
    box.append(form);
  },
};