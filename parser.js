export function parseHTMLTable(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const table = doc.querySelector("table");

  if (!table) return [];

  const rows = [];

  table.querySelectorAll("tr").forEach(tr => {
    const row = [];
    tr.querySelectorAll("td, th").forEach(cell => {
      row.push(cell.textContent.trim());
    });
    rows.push(row);
  });

  return rows;
}