import { log } from "./debug.js";
import { getFolderSubtree } from "./state.js";

export function buildExportFolder(state, folderId) {
  const subtree = getFolderSubtree(state, folderId);

  const { folders, files } = normalizeExportSubtree(
    subtree,
    folderId,
    state
  );

  const data = buildExportPayload(folders, files);

  const fileName = `${state.folders[folderId]?.name || "root"}-export.json`;

  return { data, fileName };
}
// ----------------------------
// helpers (internal)
// ----------------------------

function normalizeExportSubtree(subtree, rootFolderId, state) {
  const folders = {};
  const files = {};

  subtree.folderIds.forEach(id => {
    const folder = state.folders[id];

    folders[id] = {
      ...folder,
      parentId: id === rootFolderId ? null : folder.parentId
    };
  });

  subtree.fileIds.forEach(id => {
    files[id] = state.files[id];
  });

  return { folders, files };
}

function buildExportPayload(folders, files) {
  return {
    folders,
    files,
    version: 1,
    exportedAt: new Date().toISOString()
  };
}

// export all
export function exportAll(state) {
  const data = {
    folders: state.folders,
    files: state.files,
    exportedAt: new Date().toISOString(),
    version: 1
  };

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "vault-export.json";
  a.click();

  URL.revokeObjectURL(url);
}