

import { log } from "./debug.js";


/*************************************
 *  fuctions below  *
***************************************/







/**
 * Creates a brand-new empty application state.
 *
 * Returns:
 *   - Empty folder, file, block, attachment collections
 *   - Navigation positioned at root
 *   - No active selection
 *
 * Does NOT:
 *   - Persist
 *   - Read storage
 *   - Modify external variables
 */
export function createInitialState() {
  return {
    folders: {},   // folderId -> folder
    files: {},     // fileId   -> file
    blocks: {},    // blockId  -> block (future)
    attachments: {},

    navigation: {
      currentFolderId: null,
      activeItem: null,   // { type: "folder" | "file", id: string }
    },
    clipboard: null
  };
}

/**
 * Computes the next orderIndex for any item
 * inside a given parent folder.
 *
 * Order space is shared across files and folders.
 * algorithm --> max(files & folder .orderIndex matching parentId) + 10
 */
export function getNextListPosition(state, parentId) {
  const folderSiblings = Object.values(state.folders)
    .filter(f => f.parentId === parentId);

  const fileSiblings = Object.values(state.files)
    .filter(f => f.folderId === parentId);

  const allSiblings = [...folderSiblings, ...fileSiblings];

  if (allSiblings.length === 0) return 10;

  const maxOrder = Math.max(...allSiblings.map(i => i.orderIndex));

  return maxOrder + 10;
}


//helper functions for generating ID
export function generateId() {
  return crypto.randomUUID();
}

/**
 * Adds a new folder under the specified parent.
 *
 * Behavior:
 *   - Generates a unique ID
 *   - Determines correct orderIndex among siblings
 *   - Inserts folder into state.folders
 *
 * Returns:
 *   - New state object with folder added
 *
 * Does NOT:
 *   - Validate duplicate names
 *   - Change navigation
 *   - Trigger side effects
 *   - Mutate input state
 */
export function createFolder(state, { parentId, name }) {
  const id = generateId();

  const folder = {
    id,
    name,
    parentId,
    createdAt: Date.now,
    orderIndex: getNextListPosition(state, parentId)
  };

  return {
    ...state,
    folders: {
      ...state.folders,
      [id]: folder
    }
  };
}


/**
 * Adds a new file inside the specified folder.
 *
 * Behavior:
 *   - Generates a unique ID
 *   - Determines correct orderIndex among sibling files
 *   - Initializes description as empty
 *   - Inserts file into state.files
 *
 * Returns:
 *   - New state object with file added
 *
 * Does NOT:
 *   - Activate the file
 *   - Modify navigation
 *   - Perform persistence
 */
export function createFile(state, { title, description = "", content = "", folderId }) {
  const id = crypto.randomUUID();

  const newFile = {
    id,
    folderId,
    title: title.trim(),
    description: description.trim(),
    contentBlocks: content ? [{
      type: "text",
      data: content
    }]
      : [],
    orderIndex: getNextListPosition(state, folderId),
    createdAt: Date.now()
  };

  return {
    ...state,
    files: {
      ...state.files,
      [id]: newFile
    }
  };
}

/**
 * Removes a file from state.
 *
 * Behavior:
 *   - Removes file from state.files
 *   - Does NOT reorder remaining siblings
 *
 * Returns:
 *   - New state without the file
 *
 * Does NOT:
 *   - Remove parent folder
 *   - Adjust navigation
 *   - Handle undo
 *   - Mutate original state
 */
export function deleteFile(state, { fileId }) {
  const { [fileId]: _, ...remainingFiles } = state.files;

  return {
    ...state,
    files: remainingFiles
    // blocks & attachments cleanup comes later
  };
}


/**
 * Returns full subtree of a folder.
 *
 * Includes:
 *   - The folder itself
 *   - All descendant subfolders (recursive)
 *   - All files inside those folders
 *
 * Returns:
 *   {
 *     folderIds: string[],
 *     fileIds: string[]
 *   }
 *
 */
export function getFolderSubtree(state, rootFolderId) {
  const folderIds = [];
  const fileIds = [];

  const stack = [rootFolderId];

  while (stack.length > 0) {
    const currentId = stack.pop();
    folderIds.push(currentId);

    // Find child folders
    const childFolders = Object.values(state.folders)
      .filter(folder => folder.parentId === currentId);

    for (const folder of childFolders) {
      stack.push(folder.id);
    }

    // Find files in current folder
    const childFiles = Object.values(state.files)
      .filter(file => file.folderId === currentId);

    for (const file of childFiles) {
      fileIds.push(file.id);
    }
  }

  return { folderIds, fileIds };
}

export function isFolderDescendent(state,rootId, targetId){
  const subtree = getFolderSubtree(state, rootId);

  if(!subtree || subtree.folderIds) return false;
    
  return  Object.keys(subtree.folderIds).includes(targetId);
}



/**
 * Recursively deletes a folder and all of its contents.
 *
 * Behavior:
 *   - Removes the folder
 *   - Removes all descendant folders
 *   - Removes all files in the subtree
 *
 * Uses:
 *   getFolderSubtree()
 *
 * Returns:
 *   New state with subtree removed.
 *
 */
export function deleteFolder(state, { folderId }) {
  // Get all descendants including the folder itself
  const { folderIds, fileIds } = getFolderSubtree(state, folderId);

  const newFolders = { ...state.folders };
  const newFiles = { ...state.files };

  // Remove folders
  for (const id of folderIds) {
    delete newFolders[id];
  }

  // Remove files
  for (const id of fileIds) {
    delete newFiles[id];
  }

  return {
    ...state,
    folders: newFolders,
    files: newFiles
  };
}

/**
 * Changes the current navigation context.
 *
 * Behavior:
 *   - Sets navigation.currentFolderId
 *   - Clears activeItem
 *
 * Returns:
 *   - New state with updated navigation
 *
 * Does NOT:
 *   - Auto-select items
 *   - Validate folder existence
 *   - Trigger rendering
 */

export function navigateToFolder(state, { folderId }) {
  if (folderId === state.navigation.currentFolderId) return state;

  return {
    ...state,
    navigation: {
      ...state.navigation,
      currentFolderId: folderId,
      activeItem: null,
      lastVisitedChild: null // clear forward history
    }
  };
}


/**
 * Sets the currently selected list item.
 *
 * Behavior:
 *   - Updates navigation.activeItem
 *   - Accepts either folder or file type
 *
 * Returns:
 *   - New state with updated selection
 *
 * Does NOT:
 *   - Navigate
 *   - Validate existence
 *   - Trigger side effects
 */
export function setActiveItem(state, { type, id }) {
  return {
    ...state,
    navigation: {
      ...state.navigation,
      activeItem: { type, id }
    }
  };
}

export function updateFileContent(state, { fileId, content }) {
  const file = state.files[fileId];

  const updated = {
    ...file,
    contentBlocks: content
      ? [{ type: "text", data: content }]
      : []
  };

  return {
    ...state,
    files: {
      ...state.files,
      [fileId]: updated
    }
  };
}

// rename reducers
export function renameFile(state, { fileId, title, description }) {

  const file = state.files[fileId];

  const updated = {
    ...file,
    title,
    description
  };

  return {
    ...state,
    files: {
      ...state.files,
      [fileId]: updated
    }
  };
}

export function renameFolder(state, { folderId, name }) {

  const folder = state.folders[folderId];

  const updated = {
    ...folder,
    name
  };

  return {
    ...state,
    folders: {
      ...state.folders,
      [folderId]: updated
    }
  };
}


export function normalizeImportedState(data){

  return {
    folders:data.folders || {},
    files:data.files || {},
    navigation:{
      currentFolderId:null,
      activeItem:null,
      lastVisitedChild:null
    },
    clipboard:null
  };
}


// replace state on import if more than 1 folders from root( parentID:null) exists
export function replaceState(data) {
  return normalizeImportedState(data);
}

// table format paste
export function appendBlock(state, { fileId, block }) {
  const file = state.files[fileId];

  return {
    ...state,
    files: {
      ...state.files,
      [fileId]: {
        ...file,
        contentBlocks: [...file.contentBlocks, block]
      }
    }
  };
}

export function cutItem(state, { id, type }) {
  return {
    ...state,
    clipboard: {
      type: "cut",
      item: { id, type }
    }
  }
}

export function moveItem(state, { id, type, targetFolderId }) {

  const { folders, files } = state;

  const nextOrder = getNextListPosition(state, targetFolderId);
  // log(folders);

  if (type === "file") {
    const file = files[id];
    return {
      ...state,
      files: {
        ...state.files,
        [id]: {
          ...file,
          folderId: targetFolderId,
          orderIndex: nextOrder
        }
      }
    };
  }

  if (type === "folder") {
    const folder = folders[id];
    return {
      ...state,
      folders: {
        ...state.folders,
        [id]: {
          ...folder,
          parentId: targetFolderId,
          orderIndex: nextOrder
        }
      }
    };
  }
}

export function clearClipboard(state){
  return {
    ...state,
    clipboard: null
  };
}

/************************************************************************************************************
********************************************************************************************************************
 * STATE LAYER GUARANTEES:
 *
 * - State is immutable.
 * - All mutations are deterministic.
 * - No function produces side effects.
 * - No UI knowledge exists here.
 *
 * Coordinator is responsible for:
 *   - Deciding when mutations run
 *   - Combining mutations
 *   - Persisting state
 *   - Triggering render
 */