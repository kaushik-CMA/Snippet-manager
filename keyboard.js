import { dispatch } from "./app.js";
import { log } from "./debug.js";

export function initKeyboard() {
  document.addEventListener("keydown", handleKeys);
}

function handleKeys(e) {

    const key = e.key.toLowerCase();

  // ignore when typing inside inputs
  if (e.target.matches("input, textarea")) return;

// NEW FOLDER (more specific)
if (e.altKey && e.shiftKey && key === "n") {
  e.preventDefault();
  const name = prompt("Folder name:");

    if (!name) return;

    dispatch({
      type: "CREATE_FOLDER",
      payload: { name }
    });
}

// NEW FILE
if (e.altKey && key === "n") {
  e.preventDefault();
  dispatch({ type: "OPEN_NEW_FILE_MODAL" });
  return;
}

  // RENAME
  if (e.key === "F2") {
    dispatch({ type: "OPEN_RENAME_MODAL" });
  }

  // DELETE
  if (e.key === "Delete") {
    dispatch({ type: "DELETE_ITEM" });
  }

  // ENTER
  if (e.key === "Enter") {
    dispatch({ type: "OPEN_ACTIVE_ITEM" });
  }

 // GO TO PARENT
  if (e.altKey && e.key === "ArrowLeft") {
    e.preventDefault();
    dispatch({ type: "NAVIGATE_PARENT" });
    return;
  }
  
  // FORWARD
  if (e.altKey && e.key === "ArrowRight") {
    e.preventDefault();
    dispatch({ type: "NAVIGATE_FORWARD" });
    return;
  }

  // COPY
  if (e.altKey && e.key === "c") {
    dispatch({ type: "CONTENT_COPY" });
  }

  // EDIT CONTENT
  if (e.shiftKey && e.key === "e") {
    dispatch({ type: "UPDATE_FILE_CONTENT" });
  }

  // UNDO
  if (e.ctrlKey && e.key === "z") {
    dispatch({ type: "UNDO" });
  }

  // ESC close modal
  if (e.key === "Escape") {
    dispatch({ type: "CLOSE_MODAL" });
  }

  // MOVE DOWN
  if (e.key === "ArrowDown") {
    e.preventDefault();
    dispatch({ type: "MOVE_SELECTION", payload: { direction: 1 } });
    return;
  }

  // MOVE UP
  if (e.key === "ArrowUp") {
    e.preventDefault();
    dispatch({ type: "MOVE_SELECTION", payload: { direction: -1 } });
    return;
  }
}