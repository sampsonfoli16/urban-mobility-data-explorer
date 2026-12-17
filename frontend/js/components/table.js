// A table that can sort by column and react to row clicks
window.Table = {
  render(box, columns, rows, { onRow, onSort, sort, order } = {}) {
    const head = columns.map((column) => {
      const arrow = column.sort && column.sort === sort ? (order === "desc" ? " ▼" : " ▲") : "";
      const attrs = column.sort && onSort ? { class: "sortable", onclick: () => onSort(column.sort) } : {};
      return el("th", attrs, column.label + arrow);
    });
    const body = rows.map((row) => {
      const tr = el("tr", onRow ? { class: "clickable", tabindex: "0" } : {},
        columns.map((column) => el("td", {}, String(column.value(row)))));
      if (onRow) {
        const open = () => {
          box.querySelectorAll("tr.selected").forEach((r) => r.classList.remove("selected"));
          tr.classList.add("selected");
          onRow(row);
        };
        tr.addEventListener("click", open);
        tr.addEventListener("keydown", (e) => e.key === "Enter" && open());
      }
      return tr;
    });
    box.replaceChildren(el("div", { class: "table-wrap" },
      el("table", {}, [el("thead", {}, el("tr", {}, head)), el("tbody", {}, body)])));
    if (!rows.length) box.append(el("p", { class: "muted" }, "No trips match these filters."));
  },
};