import { 
  generateId,
  getNextListPosition
} from "./state.js";

export function mergeFolderImport(state, data) {
  if (!data?.folders || !data?.files) {
    console.warn("Invalid import data structure:", data);
    return state;
  }
  const newFolders = { ...state.folders };
  const newFiles = { ...state.files };

  const targetParent = state.navigation.currentFolderId;

  // ---- IMPORT FOLDERS ----
  Object.values(data.folders).forEach(folder => {
    newFolders[folder.id] = {
      ...folder,
      parentId: targetParent
    };
  });

  // ---- IMPORT FILES ----
  Object.values(data.files).forEach(file => {
    newFiles[file.id] = {
      ...file,
      folderId: targetParent
    };
  });

  return {
    ...state,
    folders: newFolders,
    files: newFiles
  };
}

//normalise data
export function normalizeImportData(raw) {
    if (raw.data) return raw.data;
    if (raw.subtree) return raw.subtree;
    return raw;
  }
  