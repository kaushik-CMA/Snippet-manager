export const DEBUG = true;

export function log(...args) {
  if (DEBUG) {
    console.log(...args);
  }
}