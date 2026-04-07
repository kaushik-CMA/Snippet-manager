/**
 * UI EVENTS LAYER
 *
 * Translates DOM events into action objects.
 *
 * Rules:
 * - No state access
 * - No selectors
 * - No DOM mutations beyond event handling
 * - No business logic
 *
 * This layer does NOT decide behavior.
 * It only expresses user intent via dispatch().
 */

import { dispatch } from "./app.js";
import { log } from "./debug.js";
import { openModal } from "./modal.js";
import { normalizeImportData } from "./import.js";


/**
 * Registers global event listeners once.
 *
 * Must be called once during app boot.
 */
export function initUIEvents() {
  document.addEventListener("click", onClick);
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("paste", handlePaste);
  document.getElementById("import-input").addEventListener("change", handleImportFile);
}
/* =========================  
   Click Handling
========================= */

function onClick(event) {
  const target = event.target;

  {// list-item click handler block
    const actionEl = target.closest("[data-action]");
    if (actionEl) {
      const item = actionEl.closest(".list-item");

      const type = item.dataset.type;
      const id = item.dataset.id;
      const action = actionEl.dataset.action;

      switch (action) {
        case "delete":
          dispatch({
            type: type === "folder" ? "DELETE_FOLDER" : "DELETE_FILE",
            payload: { folderId: id, fileId: id }
          });

          break;

        case "export":
          dispatch({
            type: "EXPORT_FOLDER",
            payload: { folderId: id }
          });
          break;

        case "rename":
          dispatch({
            type: "OPEN_RENAME_MODAL",
            payload: {
              id: id,
              type: type
            }
          });
          break;


      }

      return; // prevent selection click
    }
  }


  // ---- Breadcrumb navigation ----
  const crumb = target.closest("#breadcrumb-bar [data-folder-id]");
  if (crumb) {
    const folderId = crumb.dataset.folderId || null;

    dispatch({
      type: "NAVIGATE_FOLDER",
      payload: { folderId }
    });

    return;
  }

  // ---- List item click ----
  const item = target.closest(".list-item");
  if (item) {
    dispatch({
      type: "SET_ACTIVE_ITEM",
      payload: {
        type: item.dataset.type,
        id: item.dataset.id
      }
    });

    if (item.dataset.type !== "file") {
      dispatch({
        type: "OPEN_ACTIVE_ITEM"
      })
    };

  }

  if (target.id === "content-edit") {
    dispatch({ type: "OPEN_EDIT_CONTENT_MODAL" });
  }


  // ---- Action strip ----
  if (target.id === "nav-back") {
    dispatch({ type: "NAVIGATE_PARENT" });
    return;
  }

  if (target.id === "nav-forward") {
    dispatch({ type: "NAVIGATE_FORWARD" });
    return;
  }

  if (target.id === "action-new-folder") {
    const name = prompt("Folder name:");

    if (!name) return;

    dispatch({
      type: "CREATE_FOLDER",
      payload: { name }
    });
  }

  if (target.id === "action-new-file") {
    dispatch({ type: "OPEN_NEW_FILE_MODAL" });
    return;
  }

  if (target.id === "action-reset") {
    dispatch({ type: "RESET_APP" });
    return;
  }

  if (target.id === "action-import") {
    document.getElementById("import-input").click();
    return;
  }


  if (target.id === "content-copy") {
    dispatch({ type: "CONTENT_COPY" });
    return;
  }

  if (target.id === "action-undo") {
    dispatch({ type: "UNDO" });
    return;
  }

  if (target.id === "action-export-all") {
    dispatch({ type: "EXPORT_ALL" });
    return;
  }

}


/* =========================
   Keyboard Handling
========================= */

function onKeyDown(event) {
  if (event.key !== "Enter") return;

  dispatch({
    type: "ACTIVATE_ACTIVE_ITEM"
  });

}

/* =========================
   double click
========================= */

// function ondblClick(event) {

//   const item = event.target.closest(".item-label")

//   if (item) {

//     dispatch({
//       type: "OPEN_ACTIVE_ITEM"
//     });
//   }

// }


/* =========================
   Paste Handling
========================= */
function handlePaste(e) {
  dispatch({
    type: "PASTE_CLIPBOARD",
    payload: { event: e }
  });
}

// import file handling
function handleImportFile(event) {


  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    const raw = JSON.parse(reader.result);
    const data = normalizeImportData(raw);

    dispatch({
      type: "IMPORT_DATA",
      payload: data
    });
  };

  reader.readAsText(file);

  event.target.value = ""; // allow re-import same file
}