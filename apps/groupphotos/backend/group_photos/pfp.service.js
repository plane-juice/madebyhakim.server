const { createRequire } = require("module");
const fs = require("fs");
const path = require("path");
const requireFromRouter = createRequire(
    path.resolve(__dirname, "../../../../router/package.json"),
);
const sharp = requireFromRouter("sharp");

function isImage(file) {
    return file && file.mimetype && file.mimetype.startsWith("image/");
}

async function processPfp(buffer) {
    return sharp(buffer)
        .rotate()
        .resize({
            width: 512,
            height: 512,
            fit: "cover"
        })
        .jpeg({ quality: 85, mozjpeg: true })
        .toBuffer();
}

/**
 * Saves or replaces a PFP safely.
 * Writes to temp file first, then replaces.
 */
async function savePfp({ baseDir, id, file }) {
    fs.mkdirSync(baseDir, { recursive: true });

    const target = path.join(baseDir, String(id));
    const temp = target + ".tmp";

    if (file && !isImage(file))
        throw new Error("INVALID_IMAGE");

    const source = file
        ? file.buffer
        : Buffer.from(
            '<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#e5e7eb"/></svg>',
        );
    const processed = await processPfp(source);
    fs.writeFileSync(temp, processed);

    fs.renameSync(temp, target);
}

module.exports = {
    savePfp
};
