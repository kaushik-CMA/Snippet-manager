import { log } from "./debug.js";

let onSaveCallback = null;

export function openModal(config, dispatch) {
  document.getElementById("modal-title").textContent = config.title;
  document.getElementById("modal-body").innerHTML = config.bodyHTML;

  onSaveCallback = () => {
    if (config.onSave && config.onSave(dispatch) === false) return;
    closeModal();
  };

  document.getElementById("modal-overlay").classList.remove("hidden");

  // populate after render
  setTimeout(() => {
    config.populate?.();

    // 🔹 focus handling
    if (config.focusSelector) {
      const el = document.querySelector(config.focusSelector);
      if (el) {
        el.focus();
        el.select?.();
      }
    }
  }, 0);
}

export function closeModal() {
  document.getElementById("modal-overlay").classList.add("hidden");
}


//cancel click handler
document.getElementById("modal-cancel").onclick = closeModal;

// ESC key suppport
document.addEventListener("keydown", e => {
  const overlay = document.getElementById("modal-overlay");
  if (overlay.classList.contains("hidden")) return;

  if (e.key === "Escape") closeModal();
});

document.getElementById("modal-save").onclick = () => {
  if (onSaveCallback) onSaveCallback();
};

document.getElementById("modal-cancel").onclick = closeModal;

export const MODALS = {
  renameFile(file) {
    return {
      title: "Rename File",
      bodyHTML: `
        <div id="modal-error" class="error"></div>

        <label>Title</label>
        <input id="m-title" type="text">

        <label>Description</label>
        <input id="m-desc" type="text">
      `,
      focusSelector: "#m-title",
      populate() {
        document.getElementById("m-title").value = file.title; 
        document.getElementById("m-desc").value = file.description || "";
      },
      onSave(dispatch) {
        const title = document.getElementById("m-title").value.trim();
        const desc = document.getElementById("m-desc").value;
        const err = document.getElementById("modal-error");

        if (!title) {
          err.textContent = "Title required";
          return false;
        }

        dispatch({
          type: "RENAME_FILE",
          payload: { fileId: file.id, title, description: desc }
        });

        return true;
      }
    };
  },

  renameFolder(folder) {
    return {
      title: "Rename Folder",
      bodyHTML: `
        <div id="modal-error" class="error"></div>

        <label>Name</label>
        <input id="m-name" type="text">
      `,
      focusSelector: "#m-name",
      populate() {
        document.getElementById("m-name").value = folder.name;
      },
      onSave(dispatch) {
        const name = document.getElementById("m-name").value.trim();
        const err = document.getElementById("modal-error");

        if (!name) {
          err.textContent = "Name required";
          return false;
        }

        dispatch({
          type: "RENAME_FOLDER",
          payload: { folderId: folder.id, name }
        });

        return true;
      }
    };
  },
    editContent(file) {
    return {
      title: "Edit Content",

      bodyHTML: `
        <label>Content</label>
        <textarea id="m-content" rows="10"></textarea>
      `,
      focusSelector: "#m-content",

      populate() {
        const textarea = document.getElementById("m-content");

        textarea.value = file.contentBlocks
          ?.map(b => b.data)
          .join("\n\n") || "";
      },

      onSave(dispatch) {
        const content =
          document.getElementById("m-content").value;

        dispatch({
          type: "UPDATE_FILE_CONTENT",
          payload: {
            fileId: file.id,
            content
          }
        });
      }
    };
  },
  newFile() {
    return {
      title: "Create File",

      bodyHTML: `
        <div id="modal-error" class="error"></div>

        <label>Title</label>
        <input id="m-title" type="text">

        <label>Description</label>
        <input id="m-desc" type="text">

        <label>Content</label>
        <textarea id="m-content" rows="8"></textarea>
      `,

      focusSelector: "#m-title",

      onSave(dispatch) {
        const title = document.getElementById("m-title").value.trim();
        const description =
          document.getElementById("m-desc").value;
        const content =
          document.getElementById("m-content").value;

        const err = document.getElementById("modal-error");

        if (!title) {
          err.textContent = "Title is required";
          return false;
        }

        dispatch({
          type: "CREATE_FILE",
          payload: {
            title,
            description,
            content
          }
        });
      }
    };
  }
  
};