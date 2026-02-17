import { log } from "./debug.js";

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