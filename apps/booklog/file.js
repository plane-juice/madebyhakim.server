const fs = require("fs/promises");
const { ensureDirectory } = require("../../services/storage");

const libraryFolder = ensureDirectory("BookLog", "libraries");

async function readJson(relPath) {
    const fullPath = path.join(libraryFolder, relPath);
    const data = await fs.readFile(fullPath, "utf8");
    return JSON.parse(data);
}

async function writeJson(relPath, obj) {
    const fullPath = path.join(libraryFolder, relPath);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, JSON.stringify(obj, null, 2), "utf8");
}

async function readFileBuffer(relPath) {
    return await fs.readFile(path.join(libraryFolder, relPath));
}

async function writeFileBuffer(relPath, buffer) {
  const fullPath = path.join(libraryFolder, relPath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
}
async function readDir(relPath) {
  try {
    const entries = await fs.readdir(path.join(libraryFolder, relPath), { withFileTypes: true });
    return entries.map((e) => e.name);
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

async function removeDir(relPath) {
    await fs.rm(
        path.join(libraryFolder, relPath),
        { recursive: true, force: true }
    );
}

module.exports = {
  readJson,
  writeJson,
  readFileBuffer,
  writeFileBuffer,
  readDir,
  removeDir,
  libraryFolder
};
