const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../../../storage");

function resolve(...segments) {
  const resolvedPath = path.resolve(root, ...segments);
  if (resolvedPath !== root && !resolvedPath.startsWith(`${root}${path.sep}`)) {
    throw new Error("Storage path must remain inside the storage directory.");
  }

  return resolvedPath;
}

function ensureDirectory(...segments) {
  const directory = resolve(...segments);
  fs.mkdirSync(directory, { recursive: true });
  return directory;
}

ensureDirectory();

module.exports = { root, resolve, ensureDirectory };
