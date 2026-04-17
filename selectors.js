

import { setActiveItem } from "./state.js";
import { log } from "./debug.js";



/**
 * Returns a unified, sorted list of items
 * inside the currently active folder.
 *
 * Behavior:
 *   - Reads navigation.currentFolderId
 *   - Collects child folders
 *   - Collects child files
 *   - Normalizes shape to:
 *       { type, id, label, description, orderIndex }
 *   - Sorts by orderIndex
 *
 * Invariant Assumptions:
 *   - orderIndex is unique within parent
 *   - orderIndex reflects intended list order
 *
 * Does NOT:
 *   - Modify state
 *   - Apply additional filtering
 */
export function selectCurrentFolderItems(state) {
  const currentFolderId = state.navigation.currentFolderId;

  const folders = Object.values(state.folders)
    .filter(folder => folder.parentId === currentFolderId)
    .map(folder => ({
      type: "folder",
      id: folder.id,
      label: folder.name,
      description: null,
      orderIndex: folder.orderIndex
    }));

  const files = Object.values(state.files)
    .filter(file => file.folderId === currentFolderId)
    .map(file => ({
      type: "file",
      id: file.id,
      label: file.title,
      description: file.description || null,
      orderIndex: file.orderIndex
    }));

  return [...folders, ...files].sort(sortByOrderIndex
  );
}

//before rendering ensure there is active item
export function ensureActiveItem(state, items) {
  const active = state.navigation.activeItem;

  if (!items.length) {
    return {
      ...state,
      navigation: {
        ...state.navigation,
        activeItem: null
      }
    };
  }

  // no active -> set first
  if (!active) {
    return setActiveItem(state, {
      id: items[0].id,
      type: items[0].type
    })
  }

  // active not found -> reset
  const exist = items.some(i => i.id === active.id && i.type === active.type);

  if (!exist) {
    return setActiveItem(state, {
      id: items[0].id,
      type: items[0].type
    })
  }

  return state;
}


// sorting functions
function sortByOrderIndex(a, b) {
  return a.orderIndex - b.orderIndex;


}


/**
 * Builds breadcrumb path for current folder.
 *
 * Behavior:
 *   - Traverses parentId chain upward
 *   - Returns ordered list from root to current
 *
 * Returns:
 *   Array<Folder>
 *
 * Does NOT:
 *   - Include files
 *   - Mutate state
 */
export function selectBreadcrumbPath(state) {
  const path = [];
  let currentId = state.navigation.currentFolderId;

  while (currentId !== null) {
    const folder = state.folders[currentId];
    if (!folder) break;

    path.unshift({
      id: folder.id,
      name: folder.name
    });

    currentId = folder.parentId;
  }

  return path;
}


/**
 * Returns the currently active list item.
 *
 * Returns:
 *   { type, id } | null
 *
 * Does NOT:
 *   - Validate existence
 *   - Resolve full entity object
 */
// select active item
export function selectActiveItem(state) {
  return state.navigation.activeItem;
}



//select folders exist? (useful for navigation/import edge cases)
export function selectFolderExists(state, folderId) {
  if (folderId === null) return true; // root always exists
  return Boolean(state.folders[folderId]);
}

// selector: is folder empty? ( helpul for UX decision later)
export function selectIsFolderEmpty(state, folderId) {
  const hasSubfolders = Object.values(state.folders)
    .some(folder => folder.parentId === folderId);

  const hasFiles = Object.values(state.files)
    .some(file => file.folderId === folderId);

  return !hasSubfolders && !hasFiles;
}

function updateNavigation(state, updates) {
  return {
    ...state,
    navigation: {
      ...state.navigation,
      ...updates
    }
  };
}

export function navigateParent(state) {
  const currentId = state.navigation.currentFolderId;

  if (!currentId) return state;

  const parentId = state.folders[currentId]?.parentId ?? null;

  return updateNavigation(state, {
    currentFolderId: parentId,
    activeItem: null,
    lastVisitedChild: currentId
  })
}

export function navigateForward(state) {
  const child = state.navigation.lastVisitedChild;

  if (!child) return state;

  return updateNavigation(state, {
    currentFolderId: child,
    activeItem: null,
    lastVisitedChild: null
  })
}