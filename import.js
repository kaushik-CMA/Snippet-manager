import { validateImportData } from "./validate.js";

export function buildImportState(state, data) {
  validateImportData(state, data);

  const target = state.navigation.currentFolderId;

  const newFolders = { ...state.folders };
  const newFiles = { ...state.files };

  // ---- FOLDERS ----
  Object.values(data.folders || {}).forEach(folder => {
    newFolders[folder.id] = {
      ...folder,
      parentId:
        folder.parentId === null
          ? target
          : folder.parentId
    };
  });

  // ---- FILES ----
  Object.values(data.files || {}).forEach(file => {
    newFiles[file.id] = {
      ...file,
      folderId:
        file.folderId === null
          ? target
          : file.folderId
    };
  });

  return {
    ...state,
    folders: newFolders,
    files: newFiles
  };
}

export function importIntoCurrentFolder(state, data) {
  const targetParent = state.navigation.currentFolderId;

  const newFolders = { ...state.folders };
  const newFiles = { ...state.files };

  // 🟡 folders
  Object.values(data.folders || {}).forEach(folder => {
    newFolders[folder.id] = {
      ...folder,
      parentId:
        folder.parentId === null
          ? targetParent   // only shift root folders
          : folder.parentId
    };
  });

  // 🟡 files
  Object.values(data.files || {}).forEach(file => {
    newFiles[file.id] = {
      ...file,
      folderId:
        file.folderId === null
          ? targetParent   // only shift root files
          : file.folderId
    };
  });

  return {
    ...state,
    folders: newFolders,
    files: newFiles
  };
}

export function hasIdConflict(state, data) {
  const existingFolderIds = new Set(Object.keys(state.folders));
  const existingFileIds = new Set(Object.keys(state.files));

  // check folders
  for (const id of Object.keys(data.folders || {})) {
    if (existingFolderIds.has(id)) return true;
  }

  // check files
  for (const id of Object.keys(data.files || {})) {
    if (existingFileIds.has(id)) return true;
  }

  return false;
}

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
