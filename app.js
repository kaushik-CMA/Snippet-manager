/**
 * COORDINATOR LAYER (Application Core)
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
  appendBlock,
  cutItem,
  moveItem,
  clearClipboard,
  isFolderDescendent
} from "./state.js";

import { initUIEvents } from "./ui-event.js";
import { render, scrollActiveIntoView, renderClipboard } from "./render.js";
import { selectCurrentFolderItems, navigateForward, navigateParent, ensureActiveItem } from "./selectors.js";
import { log } from "./debug.js";
import { initResizer } from "./resizer.js";
import { openModal, MODALS } from "./modal.js";
import { showToast } from "./toast-tooltip.js";
import { initTooltips } from "./toast-tooltip.js";
import { buildExportFolder, exportAll } from "./export.js";
import { parseClipboard, copyBlocks } from "./clipboard.js";
import { initKeyboard } from "./keyboard.js";
import { validateState } from "./validate.js";
import { downloadJSON } from "./utils.js";
import {buildImportState} from "./import.js";

initKeyboard();// keyboard shortcuts
initTooltips();// display keyboard shortcuts on display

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

      dispatch({
        type: type === "folder" ? "DELETE_FOLDER" : "DELETE_FILE",
        payload: { folderId: id, fileId: id }
      });


      break;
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
      nextState = navigateWithAutoSelect(state, action.payload.folderId);
      break;
    }

    case "SET_ACTIVE_ITEM":
      nextState = setActiveItem(state, action.payload);
      break;

    case "RENAME_FILE":
      nextState = renameFile(state, action.payload);

      showToast("renamed");
      break;

    case "RENAME_FOLDER":
      nextState = renameFolder(state, action.payload);

      showToast("renamed");
      break;

    case "EXPORT_FOLDER": {
      const { data, fileName } = buildExportFolder(state, action.payload.folderId);
      downloadJSON(data, fileName);
      showToast("downloaded");
      break;
    }

    case "IMPORT_DATA": {
      nextState = buildImportState(state, action.payload);
      showToast("imported");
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

      return;
    }

    case "OPEN_ACTIVE_ITEM": {

      const active = state.navigation.activeItem;
      if (!active || active.type === "file") return;
      nextState = navigateToFolder(state, { folderId: active.id });

      break;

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


      nextState = setActiveItem(state, {
        id: next.id,
        type: next.type
      });

      scrollActiveIntoView();

      break;
    }

    case "NAVIGATE_PARENT":
      nextState = navigateParent(state);
      break;

    case "NAVIGATE_FORWARD":
      nextState = navigateForward(state);
      break;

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

    case "CUT_ITEM": {
      const { id, type } = action.payload;
      nextState = cutItem(state, { id, type })
      break;
    }

    case "PASTE_ITEM": {

      const clip = state.clipboard;
      if (!clip || !clip.item) return;

      const { id, type } = clip.item
      const targetFolderId = state.navigation.currentFolderId;

      // prevent self/descendent move
      if (type === "folder") {
        if (id === targetFolderId) return;

        if (isFolderDescendent(state, id, targetFolderId)) return;

        undoSnapshot = state;

        nextState = moveItem(state, { id, type, targetFolderId });
        nextState = clearClipboard;

      }


    }
      break;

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
    nextState = ensureActiveItem(nextState, selectCurrentFolderItems(nextState));
    validateState(nextState);
    state = nextState;
    persistState(state);
    render(state);
    renderClipboard(state);
  }

}

function persistState(state) {
  localStorage.setItem("appState", JSON.stringify(state));
}

function loadState() {
  const raw = localStorage.getItem("appState");
  return raw ? JSON.parse(raw) : null;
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
ensureActiveItem(state, selectCurrentFolderItems(state));
render(state);
initResizer();
clearClipboard(state);

