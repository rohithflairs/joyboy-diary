// The original diary keeps its exact API, database name and file paths.
export const original = "original";
export const validVolume = (id) =>
  typeof id === "string" &&
  (id === original || /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id));
export const validShelf = (ids) =>
  Array.isArray(ids) && ids.every(validVolume) && new Set(ids).size === ids.length;
export const bookmarks = ["claret", "honey", "sage", "blue"];
export const lettering = ["classic", "script", "modern"];
