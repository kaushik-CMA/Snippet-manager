import { log } from "./debug.js";

export function validateImportData(state, data) {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid import data");
  }

  // must be object maps
  if (typeof data.folders !== "object" || typeof data.files !== "object") {
    throw new Error("Invalid structure");
  }

  // ---- ID conflict check ----
  Object.keys(data.folders || {}).forEach(id => {
    if (state.folders[id]) {
      throw new Error(`Folder ID conflict: ${id}`);
    }
  });

  Object.keys(data.files || {}).forEach(id => {
    if (state.files[id]) {
      throw new Error(`File ID conflict: ${id}`);
    }
  });

  // ---- reference check ----
  Object.values(data.files).forEach(file => {
    if (
      file.folderId !== null &&
      !data.folders[file.folderId]
    ) {
      throw new Error(`Invalid file.folderId: ${file.id}`);
    }
  });
}

export function validateState(state){
    assertObject(state, "state");

    validateCollections(state);
    validateNavigation(state);
    validateClipboard(state);

    return true;
}

// core helpers

function assertObject(val, name){            //check if object
    if( !val || typeof val !== "object"){
        throw new Error(`${name} must be object`);
    
    }
}

function assertString(val, name){      // check if string
    if( typeof val !== "string"){
        throw new Error(`${name} must be string`);

    }
}

/* validate collections */

function validateCollections(state){
    assertObject(state.folders,"folders");

    Object.values(state.folders).forEach( f =>{
        assertString(f.id,"folder.id");
        assertString(f.name,"folder.name");

        if (f.parentId !== null && typeof f.parentId !== "string"){
            throw new Error("folder.parentID invalid")
            }
    })

    Object.values(state.files).forEach( file =>{
        assertString(file.id,"file.id");
        assertString(file.title,"file.title");

        if ( file.folderId !== null && !state.folders[file.folderId]){
            throw new Error("file.folderId invalid");
            }
        
        if (!Array.isArray(file.contentBlocks)){
            throw new Error("file.contentBlocks must be array");
            }
    })

}

//navigation validator
function validateNavigation(state){
    const nav = state.navigation;
    assertObject(nav, "navigation");

    if ( !("currentFolderId" in nav)){
            throw new Error("missing currentFolderId")
            }

    if ( nav.currentFolderId && !state.folders[nav.currentFolderId]) {
            throw new Error("currentFolderId invalid")
            }

    if (nav.activeItem){
        const { id, type } =nav.activeItem;

        if(type === "folder" && !state.folders[id]){
            throw new Error("active folder invalid");
        }

        if(type === "file" && !state.files[id]){
            throw new Error("active file invalid");
        }
    }
        
}

//clpboard validator

function validateClipboard(state){
    const cb = state.clipboard;
    if(!cb) return;

    const { item, type } = cb;

    if(!item || !item.id || !item.type){
        throw new Error(" invalid clipboard item");
    }

    if( type !== "cut"){
        throw new Error(" invalid clipboard mode");
    }
    
    if( (item.type === "folder" && !state.folders[item.id]) || (item.type === "file" && !state.files[item.id])){
        throw new Error(" clipboard item not found");
    }
}