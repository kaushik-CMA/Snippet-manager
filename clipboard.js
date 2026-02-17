import { log } from "./debug.js";

export function parseClipboard(e) {
  const html = e.clipboardData.getData("text/html");
  const text = e.clipboardData.getData("text/plain");

  if (html && html.includes("<table")) {
    return [{
      type: "table",
      data: parseHTMLTable(html)
    }];
  }

  if (text) {
    return [{
      type: "text",
      data: text
    }];
  }

  return [];
}

function parseHTMLTable(html) {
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

export async function copyBlocks(blocks) {
  if (!Array.isArray(blocks) || !blocks.length) return;

  const textParts = [];
  const htmlParts = [];

  blocks.forEach(block => {
    if (block.type === "text") {
      textParts.push(block.data);
      htmlParts.push(`<p>${escapeHTML(block.data)}</p>`);
    }

    if (block.type === "table") {
      htmlParts.push(tableToHTML(block.data));
      textParts.push(tableToTSV(block.data));
    }
  });

  const text = textParts.join("\n\n");

  const html =
    "<html><body>" +
    htmlParts.join("") +
    "</body></html>";

    log(html);

  await navigator.clipboard.write([
    new ClipboardItem({
      "text/plain": new Blob([text], { type: "text/plain" }),
      "text/html": new Blob([html], { type: "text/html" })
    })
  ]);
}


function tableToHTML(tableData) {
  let html = "<table border='1'><tbody>";

  tableData.forEach(row => {
    html += "<tr>";

    row.forEach(cell => {
      html += `<td>${escapeHTML(cell)}</td>`;
    });

    html += "</tr>";
  });

  html += "</tbody></table>";

  return html;
}

function tableToTSV(rows) {
  return rows.map(r => r.join("\t")).join("\n");
}

function escapeHTML(str) {
  return str.replace(/[&<>"']/g, m => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}