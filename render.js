/**
 * RENDER LAYER
 *
 * Responsible for projecting state into the DOM.
 *
 * Rules:
 * - Purely reads state
 * - No state mutation
 * - No dispatch
 * - No event logic
 * - No persistence
 *
 * Render must be idempotent:
 *   Calling render(state) multiple times
 *   produces the same DOM result.
 *
 * All data shaping must occur in selectors.
 */

import { log } from "./debug.js";
import {
  selectCurrentFolderItems,
  selectBreadcrumbPath,
  selectActiveItem
} from "./selectors.js";


/**
 * Root render function.
 *
 * Coordinates sub-renderers.
 *
 * Behavior:
 *   - Renders breadcrumb
 *   - Renders list panel
 *   - Renders content panel
 *
 * Does NOT:
 *   - Perform conditional logic beyond structural routing
 *   - Decide behavior
 */
export function render(state) {
  renderBreadcrumb(state);
  renderListPanel(state);
  renderContentPanel(state);
}

/* =========================
   Breadcrumb
========================= */
/**
 * Renders breadcrumb navigation UI.
 *
 * Behavior:
 *   - Uses selectBreadcrumbPath()
 *   - Clears container
 *   - Rebuilds DOM elements
 *
 * Assumes:
 *   - Breadcrumb data already structured by selector
 *
 * Does NOT:
 *   - Attach event listeners
 *   - Perform navigation
 */

function renderBreadcrumb(state) {
  const breadcrumbEl = document.getElementById("breadcrumb-bar");
  breadcrumbEl.innerHTML = "";

  const path = selectBreadcrumbPath(state);

  const home = document.createElement("span");
  home.textContent = "Home";
  home.dataset.folderId = "";
  breadcrumbEl.appendChild(home);

  path.forEach(folder => {
    const sep = document.createTextNode(" > ");
    breadcrumbEl.appendChild(sep);

    const crumb = document.createElement("span");
    crumb.textContent = folder.name;
    crumb.dataset.folderId = folder.id;

    breadcrumbEl.appendChild(crumb);
  });
}

/* =========================
   List Panel (E)
========================= */
/**
 * Renders unified list of folders and files
 * for the current folder context.
 *
 * Behavior:
 *   - Uses selectCurrentFolderItems()
 *   - Clears container
 *   - Creates one DOM node per item
 *   - Applies 'active' class based on navigation.activeItem
 *
 * Does NOT:
 *   - Filter items
 *   - Sort items
 *   - Trigger selection
 */
function renderListPanel(state) {
  const panel = document.getElementById("panel-list");
  panel.innerHTML = "";

  const items = selectCurrentFolderItems(state);
  const active = state.navigation.activeItem;

  items.forEach(item => {
    const el = document.createElement("div");
    el.className = `list-item ${item.type}`;
    el.dataset.id = item.id;
    el.dataset.type = item.type;

    if (
      active &&
      active.type === item.type &&
      active.id === item.id
    ) {
      el.classList.add("active");
    }

    // label
    const label = document.createElement("span");
    label.className = "item-label";
    label.textContent = item.label;

    el.appendChild(label);

    // description (FILES ONLY)
    if (item.type === "file" && item.description) {
      const desc = document.createElement("div");
      desc.className = "file-description";
      desc.textContent = item.description;
      el.appendChild(desc);
    }

    // actions container
    const actions = document.createElement("span");
    actions.className = "item-actions";

    const rename = document.createElement("span");
    rename.textContent = "✎";
    rename.dataset.action = "rename";
    rename.dataset.shortcut = "F2";
    actions.appendChild(rename);

    const del = document.createElement("span");
    del.textContent = "🗑";
    del.dataset.action = "delete";
    del.dataset.shortcut = "DELETE";
    actions.appendChild(del);
    

    const cut = document.createElement("span");
    cut.textContent = "✂️";
    cut.dataset.action = "cut";
    cut.dataset.shortcut = "CTRL + X";
    actions.appendChild(cut);
  

    if (item.type === "folder") {
      const exp = document.createElement("span");
      exp.textContent = "⤓";
      exp.dataset.action = "export";
      actions.appendChild(exp);
    }

    const clip = state.clipboard;
    if( clip && clip.item.id === item.id && clip.item.type === item.type){
      el.classList.add("cut");
    }

    el.appendChild(actions);
    panel.appendChild(el);
  });
}


/* =========================
   Content Panel (F)
========================= */
/**
 * Renders content panel for active file.
 *
 * Behavior:
 *   - Reads selectActiveItem()
 *   - If type !== "file", clears content
 *   - If file, retrieves full file object
 *   - Projects file data into DOM
 *
 * Does NOT:
 *   - Trigger navigation
 *   - Modify active state
 *   - Persist changes
 */
function renderContentPanel(state) {
  const body = document.getElementById("content-body");
  body.innerHTML = "";

  const active = selectActiveItem(state);
  if (!active || active.type !== "file") return;

  const file = state.files[active.id];

  if (!file.contentBlocks?.length) {
    const empty = document.createElement("p");
    empty.className = "empty-placeholder";
    empty.textContent = "No content";
    body.appendChild(empty);
    return;
  }

  file.contentBlocks.forEach(block => {
    body.appendChild(renderBlock(block));
  });
}

function renderBlock(block) {
  if (block.type === "text") {
    return renderTextBlock(block.data);
  }

  if (block.type === "table") {
    return renderTableBlock(block.data);
  }

  const unknown = document.createElement("div");
  unknown.textContent = "[Unsupported block]";
  return unknown;
}

function renderTextBlock(text) {
  const el = document.createElement("div");
  el.className = "block-text";

  el.textContent = text;

  return el;
}

function renderTableBlock(tableData) {
  const table = document.createElement("table");
  table.className = "block-table";

  tableData.forEach(row => {
    const tr = document.createElement("tr");

    row.forEach(cell => {
      const td = document.createElement("td");
      td.textContent = cell;
      tr.appendChild(td);
    });

    table.appendChild(tr);
  });

  return table;
}

export function scrollActiveIntoView() {
  const el = document.querySelector(".list-item.active");
  if (el) {
    el.scrollIntoView({
      block: "nearest"
    });
  }
}

export function renderClipboard(state){

  const el = document.querySelector("#action-clipboard");

  el.innerHTML= "";

  if(!state.clipboard) return;

  const { id, type} = state.clipboard.item;

  const label = type === "folder"? state.folders[id]?.name: state.files[id]?.title;

  const text = document.createElement("span");
  text.textContent = `📋 ${label}`;


  const pasteBtn = document.createElement("button");
  pasteBtn.id = "action-paste";
  pasteBtn.textContent = "Paste";

  el.appendChild(text);
  el.appendChild(pasteBtn);
  
}