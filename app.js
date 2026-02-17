/**
 * COORDINATOR LAYER (Application Core)
 *
 * Responsibilities:
 * - Owns canonical application state
 * - Interprets dispatched actions
 * - Applies pure mutations
 * - Triggers persistence
 * - Triggers render
 *
 * Rules:
 * - Only this file may replace `state`
 * - Only this file calls render()
 * - Only this file writes to localStorage
 * - No DOM logic here
 * - No selector-heavy logic beyond orchestration
 *
 * State transitions remain pure in state.js.
 */

import {
  createInitialState,
  createFolder,
  createFile,
  deleteFile,
  deleteFolder,
  navigateToFolder,
  setActiveItem,
  getFolderSubtree,
  updateFileContent,
  renameFile,
  renameFolder,
  replaceState,
  appendBlock 
} from "./state.js";

import { initUIEvents } from "./ui-event.js";
import { render,scrollActiveIntoView } from "./render.js";
import { selectCurrentFolderItems } from "./selectors.js";
import { log } from "./debug.js";
import { mergeFolderImport } from "./import.js";
import { initResizer } from "./resizer.js";
import { openModal, MODALS } from "./modal.js";
import { showToast } from "./toast-tooltip.js";
import { initTooltips } from "./toast-tooltip.js";
import { exportAll } from "./export.js";
import { parseClipboard,copyBlocks } from "./clipboard.js";
import { initKeyboard } from "./keyboard.js";

initKeyboard();// keyboard shortcuts
initTooltips();// display keyboard shortcuts on display
/**
 * Canonical application state.
 *
 * Must only be mutated by replacing reference,
 * never by direct property modification.
 */
let state = loadState() || createInitialState();


let undoSnapshot = null;

function navigateWithAutoSelect(currentState, folderId) {
  let tempState = navigateToFolder(currentState, { folderId });

  const items = selectCurrentFolderItems(tempState);

  if (items.length > 0) {
    tempState = setActiveItem(tempState, {
      type: items[0].type,
      id: items[0].id
    });
  }
  
  return tempState;
  
}
// export data function
function downloadJSON(data, filename) {
  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}


/**
 * Central action interpreter.
 *
 * Flow:
 *   1. Receive action
 *   2. Compute nextState using pure functions
 *   3. If state changed:
 *        - Replace state reference
 *        - Persist state
 *        - Render UI
 *
 * Guarantees:
 *   - State transitions are atomic
 *   - Render runs only after committed state
 */
export function dispatch(action) {
  let nextState = state;

  switch (action.type) {
    case "CREATE_FOLDER":
      nextState = createFolder(state, {
        ...action.payload,
        parentId: state.navigation.currentFolderId
      });
      showToast("folder created");
      break;

    case "CREATE_FILE":
      nextState = createFile(state, {
        ...action.payload,
        folderId: state.navigation.currentFolderId
      });
      showToast("file created");
      break;
     
    case "DELETE_ITEM": {

      let id, type;

      // If payload exists (mouse click)
      if (action.payload) {
        ({ id, type } = action.payload);
      } 
      // Otherwise use active item (keyboard)
      else {
        const active = state.navigation.activeItem;
        if (!active) {
          showToast("Nothing selected");
          return;
        }
        ({ id, type } = active);
      }

      undoSnapshot = state;

      if (type === "file") {
        state = deleteFile(state, { fileId: id });
      }

      if (type === "folder") {
        state = deleteFolder(state, { folderId: id });
      }

      render(state);
      persistState(state);
      showToast("Deleted ✔️");

      return;
    }  

    case "DELETE_FILE": {
      undoSnapshot = state;

      const { fileId } = action.payload;

      let tempState = deleteFile(state, action.payload);
      showToast("file deleted");

      const active = state.navigation.activeItem;

      if (active && active.type === "file" && active.id === fileId) {
        const items = selectCurrentFolderItems(tempState);

        if (items.length > 0) {
          tempState = setActiveItem(tempState, {
            type: items[0].type,
            id: items[0].id
          });
        } else {
          tempState = {
            ...tempState,
            navigation: {
              ...tempState.navigation,
              activeItem: null
            }
          };
        }
      }

      nextState = tempState;
      break;
    }

    case "DELETE_FOLDER":
      undoSnapshot = state;
      nextState = deleteFolder(state, action.payload);
      showToast("folder deleted");
      break;

    case "NAVIGATE_FOLDER": {
      nextState = navigateWithAutoSelect(state,action.payload.folderId);
      break;
    }

    case "SET_ACTIVE_ITEM":
      nextState = setActiveItem(state, action.payload);
      break;

    case "ACTIVATE_ACTIVE_ITEM": {
      const active = state.navigation.activeItem;
      if (!active) break;

      if (active.type === "folder") {
        nextState = navigateWithAutoSelect(state,active.id);
      }

      break;
    }

    case "RENAME_FILE":
      nextState = renameFile(state, action.payload);
      log("rename file triggered");
      showToast("renamed");
      break;

    case "RENAME_FOLDER":
      nextState = renameFolder(state, action.payload);
      log("rename folder triggered");
      showToast("renamed");
      break;
      
    case "EXPORT_FOLDER": {
      const { folderId } = action.payload;

      const subtree = getFolderSubtree(state, folderId);

      const exportData = {
        folders: subtree.folderIds.map(id => state.folders[id]),
        files: subtree.fileIds.map(id => state.files[id])
      };

      const folderName = state.folders[folderId]?.name || "root";

      downloadJSON(exportData, `${folderName}-export.json`);
      showToast("downloaded");

      break;
    }

    case "IMPORT_DATA": {
      if (isVaultImport(action.payload)) {
        nextState = replaceState(action.payload);
      } else {
        nextState = mergeFolderImport(state, action.payload);
      }
      break;
    }

    case "EXPORT_ALL":
      exportAll(state);
      showToast("everything downloaded");
      break;

    case "UPDATE_FILE_CONTENT":
      nextState = updateFileContent(state, action.payload);
      showToast("content edited");
      break;

    case "PASTE_CLIPBOARD": {
      const e = action.payload.event;

      const modalOpen =
        !document.getElementById("modal-overlay")
          .classList.contains("hidden");

      if (modalOpen) return;

      const active = state.navigation.activeItem;
      if (!active || active.type !== "file") return;

      const blocks = parseClipboard(e);
      if (!blocks.length) return;

      e.preventDefault();

      blocks.forEach(block => {
        state = appendBlock(state, {
          fileId: active.id,
          block
        });
      });

      render(state);
      persistState(state);
      return;
    }

    case "OPEN_ACTIVE_ITEM": {
      const active = state.navigation.activeItem;

      if (!active) return;

      // open folder
      if (active.type === "folder") {
        state = navigateToFolder(state, { folderId: active.id });
        render(state);
        persistState(state);
        return;
      }

      // open file → edit content
      if (active.type === "file") {
        openModal(
          MODALS.editContent(state.files[active.id]),
          dispatch
        );
        return;
      }
    }

    case "MOVE_SELECTION": {
      const items = selectCurrentFolderItems(state);
      if (!items.length) return;

      const active = state.navigation.activeItem;
      const dir = action.payload.direction;

      let index = items.findIndex(
        item => active && item.id === active.id && item.type === active.type
      );

      // nothing active → select first
      if (index === -1) {
        index = 0;
      } else {
        index += dir;
      }

      // boundary guard
      if (index < 0 || index >= items.length) return;

      const next = items[index];

      state = setActiveItem(state, {
        id: next.id,
        type: next.type
      });

      render(state);
      scrollActiveIntoView();

      return;
    }

    case "NAVIGATE_PARENT": {
      const currentId = state.navigation.currentFolderId;
      if (!currentId) return;

      const parentId = state.folders[currentId]?.parentId ?? null;

      state = {
        ...state,
        navigation: {
          ...state.navigation,
          currentFolderId: parentId,
          activeItem: null,
          lastVisitedChild: currentId   // ⭐ remember where we came from
        }
      };

      render(state);
      return;
    }

    case "NAVIGATE_FORWARD": {
      const child = state.navigation.lastVisitedChild;
      if (!child) return;

      state = {
        ...state,
        navigation: {
          ...state.navigation,
          currentFolderId: child,
          activeItem: null,
          lastVisitedChild: null
        }
      };

      render(state);
      return;
    }

    case "APPEND_BLOCK":
      nextState = appendBlock(state, action.payload);
      break;

    case "OPEN_EDIT_CONTENT_MODAL": {
      const active = state.navigation.activeItem;
      if (!active || active.type !== "file") return;

      const file = state.files[active.id];

      openModal(MODALS.editContent(file), dispatch);
      return;
    }
    case "OPEN_RENAME_MODAL": {
      const active = state.navigation.activeItem;

      if (!active) return;

      const { id, type } = active;
      
      if (type === "file") {
        openModal(MODALS.renameFile(state.files[id]), dispatch);
      }

      if (type === "folder") {
        openModal(MODALS.renameFolder(state.folders[id]), dispatch);
      }

      return;
    }

    case "OPEN_NEW_FILE_MODAL":
      openModal(MODALS.newFile(), dispatch);
      return;

    case "RESET_APP":
      undoSnapshot = state;
      nextState = createInitialState();
      break;

    case "CONTENT_COPY": {
      const active = state.navigation.activeItem;

      if (!active || active.type !== "file") {
        showToast("Nothing to copy");
        return;
      }

      const file = state.files[active.id];
      const blocks = file.contentBlocks || [];

      if (!blocks.length) {
        showToast("Nothing to copy");
        return;
      }

      copyBlocks(blocks);
      showToast("Copied to clipboard ✔️");
      return;
    }

    case "UNDO":
      if (undoSnapshot) {
        nextState = undoSnapshot;
        undoSnapshot = null;
      }
      break;

    default:
      return;
  }

  if (nextState !== state) {
    state = nextState;
    persistState(state);
    render(state);
  }
}

function persistState(state) {
  localStorage.setItem("appState", JSON.stringify(state));
}

function loadState() {
  const raw = localStorage.getItem("appState");
  return raw ? JSON.parse(raw) : null;
}

function isVaultImport(data) {
  if (
    !data ||
    typeof data !== "object" ||
    !data.folders ||
    typeof data.folders !== "object"
  ) {
    return false;
  }

  const rootFolders = Object.values(data.folders)
    .filter(f => f && f.parentId === null);

  return rootFolders.length > 1;
}


/**
 * Application bootstrap.
 *
 * - Registers UI event listeners
 * - Performs initial render
 *
 * Must run only once.
 */
initUIEvents();
render(state);
initResizer();

