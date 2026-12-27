const { createRequire } = require("module");
const fs = require("fs");
const path = require("path");
const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../../router/package.json"),
);
const express = requireFromRouter("express");
const router = express.Router();
const multer = requireFromRouter("multer");
const sharp = requireFromRouter("sharp");
const FileType = requireFromRouter("file-type");
const pool = require("../../../services/sql");
const { getUserFromSession: getUser } = require("../../www/backend/auth.js");
const { canViewAlbum, hasPermission } = require("./permissions.js");
const mime = requireFromRouter("mime-types");
const archiver = requireFromRouter("archiver");
const storage = require("../../../services/storage");
const {
  enqueueVideoProcessing,
  getVideoProcessingStatus,
} = require("./video-processing.js");

const upload = multer({ storage: multer.memoryStorage() });
const BASE_DIR = storage.ensureDirectory("groupPhotos");
for (const directory of [
  "temp",
  "temp_chunks",
  "fulls",
  "previews",
  "thumbnails",
]) {
  storage.ensureDirectory("groupPhotos", directory);
}

/* ---------------- helpers ---------------- */

async function createPlaceholder(label) {
  const svg = Buffer.from(
    `<svg width="320" height="240" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#e5e7eb"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="24" fill="#374151">${label}</text></svg>`,
  );
  return sharp(svg).jpeg().toBuffer();
}

async function createThumbnail(inputPath, outputPath, mimeType) {
  if (mimeType == "image") {
    const buffer = fs.readFileSync(inputPath);

    const thumbnail = await sharp(buffer)
      .rotate()
      .resize(160, 160, { fit: "cover" })
      .jpeg({ quality: 70, mozjpeg: true })
      .toBuffer();

    fs.writeFileSync(outputPath, thumbnail);
    return;
  }

  fs.writeFileSync(outputPath, await createPlaceholder("File"));
}

async function createPreview(inputPath, outputPath, mimeType) {
  // IMAGE
  if (mimeType == "image") {
    const buffer = fs.readFileSync(inputPath);
    const preview = await sharp(buffer)
      .rotate()
      .resize({ height: 1080, withoutEnlargement: true })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer();

    fs.writeFileSync(outputPath, preview);
    return;
  }

  fs.writeFileSync(outputPath, await createPlaceholder("File"));
}

function serveFile(req, res, filePath, mimeType, ext, filename = "file") {
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "File not found" });
  }

  const stat = fs.statSync(filePath);

  res.setHeader("Content-Type", mimeType || "application/octet-stream");
  res.setHeader("Content-Disposition", `inline; filename="${filename}.${ext}"`);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("Accept-Ranges", "bytes");

  const rangeHeader = req.headers.range;
  const rangeMatch =
    typeof rangeHeader === "string" &&
    /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());

  if (rangeMatch && (rangeMatch[1] || rangeMatch[2])) {
    const size = stat.size;
    let start;
    let end;

    if (!rangeMatch[1]) {
      const suffixLength = Number(rangeMatch[2]);
      if (suffixLength === 0 || size === 0) {
        res.setHeader("Content-Range", `bytes */${size}`);
        return res.status(416).end();
      }
      start = Math.max(size - suffixLength, 0);
      end = size - 1;
    } else {
      start = Number(rangeMatch[1]);
      end = rangeMatch[2] ? Number(rangeMatch[2]) : size - 1;
      if (
        !Number.isSafeInteger(start) ||
        start >= size ||
        end < start ||
        size === 0
      ) {
        res.setHeader("Content-Range", `bytes */${size}`);
        return res.status(416).end();
      }
      end = Math.min(end, size - 1);
    }

    res.status(206);
    res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
    res.setHeader("Content-Length", end - start + 1);
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }

  res.setHeader("Content-Length", stat.size);
  fs.createReadStream(filePath).pipe(res);
}
router.get(
  "/group_photos/:groupId/:albumId/:fileId/thumbnail",
  async (req, res) => {
    const user = await getUser(req.cookies.session, res);

    if (!user.signed_in) {
      return res.status(401).json({ error: "You must be logged in" });
    }

    const { albumId, fileId } = req.params;

    if (!(await canViewAlbum(user.id, albumId, req.params.groupId))) {
      return res.status(403).json({ error: "No album access" });
    }
    const [[fileInfo]] = await pool.execute(
      "SELECT mime, ext,name FROM groupphotos.photos WHERE id = ? AND album_id = ? LIMIT 1",
      [fileId, albumId],
    );
    serveFile(
      req,
      res,
      path.join(BASE_DIR, "thumbnails", fileId),
      fileInfo.mime,
      fileInfo.ext,
      fileInfo.name,
    );
  },
);
function serveZip(res, files, zipName) {
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", `attachment; filename="${zipName}"`);

  const archive = archiver("zip", {
    zlib: { level: 6 },
  });

  archive.on("error", (err) => {
    console.error("ZIP error:", err);
    res.destroy(err);
  });

  archive.pipe(res);

  for (const file of files) {
    if (fs.existsSync(file.path)) {
      archive.file(file.path, {
        name: file.name,
      });
    }
  }

  archive.finalize();
}
router.post("/group_photos/:groupId/:albumId/download", async (req, res) => {
  const user = await getUser(req.cookies.session, res);

  if (!user.signed_in) {
    return res.status(401).json({
      error: "You must be logged in",
    });
  }

  const { groupId, albumId } = req.params;

  if (!(await canViewAlbum(user.id, albumId, groupId))) {
    return res.status(403).json({
      error: "No album access",
    });
  }

  const { fileIds } = req.body;

  if (!Array.isArray(fileIds) || fileIds.length === 0) {
    return res.status(400).json({
      error: "No files specified",
    });
  }

  const ids = [...new Set(fileIds)];

  const placeholders = ids.map(() => "?").join(",");

  const [rows] = await pool.execute(
    `
      SELECT id, mime, ext, name
      FROM groupphotos.photos
      WHERE album_id = ? AND id IN (${placeholders})
      `,
    [albumId, ...ids],
  );

  const files = [];

  for (const file of rows) {
    const filePath = path.join(BASE_DIR, "fulls", file.id);

    if (!fs.existsSync(filePath)) {
      continue;
    }

    files.push({
      path: filePath,
      name: `${file.name}.${file.ext}`,
    });
  }

  if (files.length === 0) {
    return res.status(404).json({
      error: "No files available",
    });
  }

  return serveZip(res, files, "photos.zip");
});
router.post(
  "/group_photos/:groupId/:albumId/preview-download",
  async (req, res) => {
    const user = await getUser(req.cookies.session, res);

    if (!user.signed_in) {
      return res.status(401).json({
        error: "You must be logged in",
      });
    }

    const { groupId, albumId } = req.params;

    if (!(await canViewAlbum(user.id, albumId, groupId))) {
      return res.status(403).json({
        error: "No album access",
      });
    }

    const { fileIds } = req.body;

    if (!Array.isArray(fileIds) || fileIds.length === 0) {
      return res.status(400).json({
        error: "No files specified",
      });
    }

    const ids = [...new Set(fileIds)];

    const placeholders = ids.map(() => "?").join(",");

    const [rows] = await pool.execute(
      `
      SELECT id, mime, ext, name
      FROM groupphotos.photos
      WHERE album_id = ? AND id IN (${placeholders})
      `,
      [albumId, ...ids],
    );

    const files = [];

    for (const file of rows) {
      const isPreviewable =
        file.mime.startsWith("image/") || file.mime.startsWith("video/");

      const filePath = path.join(
        BASE_DIR,
        isPreviewable ? "previews" : "fulls",
        String(file.id),
      );

      if (!fs.existsSync(filePath)) {
        continue;
      }

      files.push({
        path: filePath,
        name: `${file.name}.${file.ext}`,
      });
    }

    if (files.length === 0) {
      return res.status(404).json({
        error: "No previews available",
      });
    }

    return serveZip(res, files, "previews.zip");
  },
);
router.get(
  "/group_photos/:groupId/:albumId/:fileId/preview",
  async (req, res) => {
    const user = await getUser(req.cookies.session, res);

    if (!user.signed_in) {
      return res.status(401).json({ error: "You must be logged in" });
    }

    const { groupId, albumId, fileId } = req.params;

    if (!(await canViewAlbum(user.id, albumId, groupId))) {
      return res.status(403).json({ error: "No album access" });
    }
    const [[fileInfo]] = await pool.execute(
      "SELECT mime, ext,name FROM groupphotos.photos WHERE id = ? AND album_id = ? LIMIT 1",
      [fileId, albumId],
    );
    const previewPath = path.join(BASE_DIR, "previews", fileId);
    console.log(fileInfo);
    if (fs.existsSync(previewPath)) {
      return serveFile(
        req,
        res,
        previewPath,
        fileInfo.mime,
        fileInfo.ext,
        fileInfo.name,
      );
    }

    // fallback to full (for videos)
    serveFile(
      req,
      res,
      path.join(BASE_DIR, "fulls", fileId),
      fileInfo.mime,
      fileInfo.ext,
      fileInfo.name,
    );
  },
);
router.get("/group_photos/:groupId/:albumId/:fileId/full", async (req, res) => {
  const user = await getUser(req.cookies.session, res);

  if (!user.signed_in) {
    return res.status(401).json({ error: "You must be logged in" });
  }

  const { groupId, albumId, fileId } = req.params;

  if (!(await canViewAlbum(user.id, albumId, groupId))) {
    return res.status(403).json({ error: "No album access" });
  }

  const full = path.join(BASE_DIR, "fulls", fileId);

  if (fs.existsSync(full)) {
    const [[fileInfo]] = await pool.execute(
      "SELECT mime, ext,name FROM groupphotos.photos WHERE id = ? AND album_id = ? LIMIT 1",
      [fileId, albumId],
    );
    return serveFile(
      req,
      res,
      full,
      fileInfo.mime,
      fileInfo.ext,
      fileInfo.name,
    );
  }
});

/* ---------------- upload photo ---------------- */
const photoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, storage.ensureDirectory("groupPhotos", "temp"));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + "_" + Math.random().toString(36).slice(2) + ext);
  },
});

const photosUpload = multer({
  storage: photoStorage,
  limits: { fileSize: 15 * 1024 * 1024 },
});

router.post(
  "/group_photos/:groupId/:albumId/chunk",
  photosUpload.single("chunk"),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No chunk uploaded" });
    }
    const user = await getUser(req.cookies.session, res);
    if (!user.signed_in)
      return res.status(401).json({ error: "login required" });
    const { groupId, albumId } = req.params;
    if (!(await hasPermission(user.id, "upload_file", albumId, groupId))) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const { index, total, uploadId } = req.body;
    const chunkIndex = Number(index);
    const totalChunks = Number(total);
    if (
      typeof uploadId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(uploadId) ||
      !Number.isInteger(chunkIndex) ||
      !Number.isInteger(totalChunks) ||
      chunkIndex < 0 ||
      totalChunks < 1 ||
      chunkIndex >= totalChunks
    ) {
      await fs.promises.unlink(req.file.path);
      return res.status(400).json({ error: "Invalid chunk details" });
    }

    const tempDir = path.join(
      BASE_DIR,
      "temp_chunks",
      `${user.id}-${uploadId}`,
    );

    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    await fs.promises.rename(
      req.file.path,
      path.join(tempDir, String(chunkIndex)),
    );

    res.json({ success: true });
  },
);
router.post("/group_photos/:groupId/:albumId/merge", async (req, res) => {
  const user = await getUser(req.cookies.session, res);
  if (!user.signed_in) return res.status(401).json({ error: "login required" });

  const { groupId, albumId } = req.params;
  const { filename, totalChunks, uploadId } = req.body;
  let photoId = null;

  if (!(await hasPermission(user.id, "upload_file", albumId, groupId)))
    return res.status(403).json({ error: "Forbidden" });

  if (
    typeof filename !== "string" ||
    !Number.isInteger(totalChunks) ||
    totalChunks < 1 ||
    typeof uploadId !== "string" ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(uploadId)
  ) {
    return res.status(400).json({ error: "Invalid upload details" });
  }

  const tempDir = path.join(BASE_DIR, "temp_chunks", `${user.id}-${uploadId}`);

  try {
    const ext = path.extname(filename);

    const [result] = await pool.execute(
      `INSERT INTO groupphotos.photos (album_id,created_at,name,owner_id,mime,ext)
VALUES (?,?,?,?,?,?)`,
      [
        albumId,
        Date.now(),
        path.basename(filename, ext),
        user.id,
        "application/octet-stream",
        "bin",
      ],
    );
    photoId = result.insertId;

    const finalPath = path.join(BASE_DIR, "fulls", String(photoId));

    const writeStream = fs.createWriteStream(finalPath);

    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = path.join(tempDir, String(i));

      await new Promise((resolve, reject) => {
        const read = fs.createReadStream(chunkPath);

        read.on("end", resolve);
        read.on("error", reject);

        read.pipe(writeStream, { end: false });
      });
    }
    writeStream.end();

    await new Promise((r) => writeStream.on("finish", r));

    fs.rmSync(tempDir, { recursive: true, force: true });

    const type = await FileType.fromFile(finalPath);
    const mime = type?.mime || "application/octet-stream";

    await pool.execute(
      "UPDATE groupphotos.photos SET mime=?, ext=? WHERE id=? AND album_id=?",
      [mime, ext, photoId, albumId],
    );

    const mimeType = mime.startsWith("image/")
      ? "image"
      : mime.startsWith("video/")
        ? "video"
        : "application/octet-stream";
    console.log(mime);

    if (mimeType === "video") {
      await enqueueVideoProcessing(photoId, albumId);
      return res.status(202).json({
        success: true,
        photo_id: photoId,
        status: "queued",
      });
    }

    await createThumbnail(
      finalPath,
      path.join(BASE_DIR, "thumbnails", String(photoId)),
      mimeType,
    );
    if (mime === "image/gif") {
      fs.copyFile(
        finalPath,
        path.join(BASE_DIR, "previews", String(photoId)),
        () => {},
      );

      return res.json({ success: true, photo_id: photoId });
    }
    await createPreview(
      finalPath,
      path.join(BASE_DIR, "previews", String(photoId)),
      mimeType,
    );

    res.json({ success: true, photo_id: photoId });
  } catch (err) {
    fs.rmSync(tempDir, { recursive: true, force: true });
    if (photoId) {
      await pool.execute(
        "DELETE FROM groupphotos.photos WHERE id = ? AND album_id = ?",
        [photoId, albumId],
      );
      for (const directory of ["fulls", "previews", "thumbnails"]) {
        try {
          fs.unlinkSync(path.join(BASE_DIR, directory, String(photoId)));
        } catch (_) {}
      }
    }
    console.error(err);
    res.status(500).json({ error: "Upload failed" });
  }
});

router.get(
  "/group_photos/:groupId/:albumId/:photoId/processing",
  async (req, res) => {
    const user = await getUser(req.cookies.session, res);
    if (!user.signed_in) {
      return res.status(401).json({ error: "login required" });
    }

    const { groupId, albumId, photoId } = req.params;
    if (!(await canViewAlbum(user.id, albumId, groupId))) {
      return res.status(403).json({ error: "No album access" });
    }

    const [[photo]] = await pool.execute(
      "SELECT mime FROM groupphotos.photos WHERE id = ? AND album_id = ? LIMIT 1",
      [photoId, albumId],
    );
    if (!photo) return res.status(404).json({ error: "Photo not found" });

    let status;
    if (photo.mime?.startsWith("video/")) {
      status = await getVideoProcessingStatus(photoId, albumId);
      status ||= "processing";
    } else {
      status =
        fs.existsSync(path.join(BASE_DIR, "thumbnails", photoId)) &&
        fs.existsSync(path.join(BASE_DIR, "previews", photoId))
          ? "ready"
          : "processing";
    }

    return res.json({
      status,
      error: status === "failed" ? "Video processing failed." : null,
    });
  },
);

/* ---------------- delete photo ---------------- */

router.post(
  "/group_photos/:groupId/:albumId/:photoId/delete",
  async (req, res) => {
    const user = await getUser(req.cookies.session, res);
    if (!user.signed_in)
      return res.status(401).json({ error: "You must be logged in" });

    const { groupId, albumId, photoId } = req.params;

    const [[photo]] = await pool.execute(
      `
            SELECT owner_id
            FROM groupphotos.photos
            WHERE id = ? AND album_id = ?
            LIMIT 1
            `,
      [photoId, albumId],
    );

    if (!photo) return res.status(404).json({ error: "Photo not found" });
    if (photo.owner_id != user.id)
      if (!(await hasPermission(user.id, "delete_file", albumId, groupId))) {
        return res.status(403).json({ error: "Forbidden" });
      }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      await conn.execute(
        `DELETE FROM groupphotos.photos WHERE id = ? AND album_id = ?`,
        [photoId, albumId],
      );

      // Best-effort filesystem cleanup
      try {
        fs.unlinkSync(path.join(BASE_DIR, "fulls", String(photoId)));
        fs.unlinkSync(path.join(BASE_DIR, "previews", String(photoId)));
        fs.unlinkSync(path.join(BASE_DIR, "thumbnails", String(photoId)));
      } catch (_) {}

      await conn.commit();

      res.json({ success: true });
    } catch (err) {
      await conn.rollback();
      console.error(err);
      res.status(500).json({
        error: "Failed to delete photo",
      });
    } finally {
      conn.release();
    }
  },
);

module.exports = router;
