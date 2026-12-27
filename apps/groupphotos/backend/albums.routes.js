const { createRequire } = require("module");
const fs = require("fs");
const path = require("path");
const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../../router/package.json"),
);
const express = requireFromRouter("express");
const router = express.Router();
const multer = requireFromRouter("multer");
const { savePfp } = require("./pfp.service.js");
const MAX_PROFILE_PICTURE_SIZE = 15 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PROFILE_PICTURE_SIZE },
});
const pool = require("../../../services/sql");
const { getUserFromSession: getUser } = require("../../www/backend/auth.js");
const { canViewAlbum, hasPermission } = require("./permissions.js");
const { getVideoProcessingStatuses } = require("./video-processing.js");

const storage = require("../../../services/storage");
const BASE_DIR = storage.resolve("groupPhotos");

/* ---------------- helpers ---------------- */

router.get(
  "/group_photos/:groupId/:albumId/thumbnails{/:cursor}",
  async (req, res) => {
    try {
      const user = await getUser(req.cookies.session, res);
      if (!user?.signed_in) {
        return res.status(401).json({ error: "Unauthenticated" });
      }

      const { groupId, albumId, cursor } = req.params;

      const before = Number(cursor) || Number.MAX_SAFE_INTEGER;
      const LIMIT = 50;

      if (!Number(albumId) || !Number(groupId)) {
        return res.status(400).json({ error: "Invalid parameters" });
      }

      if (!(await canViewAlbum(user.id, albumId, groupId))) {
        return res.status(403).json({ error: "No album access" });
      }

      // Fetch photos
      const [photos] = await pool.execute(
        `
      SELECT id, name, owner_id, mime
      FROM groupphotos.photos
      WHERE album_id = ?
        AND id < ?
      ORDER BY id DESC
      LIMIT ?
      `,
        [albumId, before, LIMIT],
      );

      const videoStatuses = await getVideoProcessingStatuses(
        photos
          .filter((photo) => photo.mime?.startsWith("video/"))
          .map((photo) => photo.id),
        albumId,
      );
      for (const photo of photos) {
        if (photo.mime?.startsWith("video/")) {
          const status = videoStatuses.get(String(photo.id)) || "processing";
          photo.processingStatus = status === "ready" ? null : status;
          continue;
        }

        const id = String(photo.id);
        photo.processingStatus =
          fs.existsSync(path.join(BASE_DIR, "thumbnails", id)) &&
          fs.existsSync(path.join(BASE_DIR, "previews", id))
            ? null
            : "processing";
      }

      const nextCursor =
        photos.length === LIMIT ? photos[photos.length - 1].id : null;

      res.json({
        photos,
        nextCursor,
      });
    } catch (err) {
      console.error("Thumbnail fetch error:", err);
      res.status(500).json({ error: "Server error" });
    }
  },
);

/* ---------------- create album ---------------- */
//rework this too!!
router.post(
  "/group_photos/:groupId/:albumId/pfp",
  upload.single("pfp"),
  async (req, res) => {
    const user = await getUser(req.cookies.session, res);
    if (!user.signed_in)
      return res.status(401).json({ error: "You must be logged in" });

    const { albumId } = req.params;

    if (
      !(await hasPermission(
        user.id,
        "modify_album",
        albumId,
        req.params.groupId,
      ))
    )
      return res.status(403).json({
        error: "Forbidden",
      });
    try {
      await savePfp({
        baseDir: path.join(BASE_DIR, "system/albumpfp"),
        id: albumId,
        file: req.file,
      });

      res.json({ success: true });
    } catch (err) {
      if (err.message === "INVALID_IMAGE") {
        return res.status(400).json({
          error: "Album picture must be an image",
        });
      }
      throw err;
    }
  },
);

router.post("/group_photos/:groupId/create_album", async (req, res) => {
  const user = await getUser(req.cookies.session, res);
  if (!user.signed_in)
    return res.status(401).json({ error: "Unauthenticated" });

  const { groupId } = req.params;
  const { name = "new album", restricted_album = false } = req.body;

  if (!(await hasPermission(user.id, "create_album", null, groupId)))
    return res.status(403).json({
      error: "Forbidden",
    });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [result] = await conn.execute(
      `INSERT INTO groupphotos.albums (group_id, name, created_at)
             VALUES (?, ?, ?)`,
      [groupId, name, Date.now()],
    );

    const albumId = result.insertId;

    // If not restricted, link NULL role (default members)
    if (!restricted_album) {
      await conn.execute(
        `
                INSERT INTO groupphotos.roles_linked_to_albums (album_id, role_id)
                SELECT ?, id
                FROM groupphotos.roles
                WHERE group_id = ? AND name IS NULL
                `,
        [albumId, groupId],
      );
    }

    await conn.commit();
    await savePfp({
      baseDir: path.join(BASE_DIR, "system/albumpfp"),
      id: albumId,
      file: req.file,
    });

    res.json({
      success: true,
      album: {
        id: albumId,
        name,
      },
    });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({
      error: "Failed to create album",
    });
  } finally {
    conn.release();
  }
});

/* ---------------- delete album ---------------- */
//re work this !!!!
router.delete("/group_photos/:groupId/:albumId", async (req, res) => {
  const user = await getUser(req.cookies.session, res);
  if (!user.signed_in)
    return res.status(401).json({ error: "You must be logged in" });

  const { groupId, albumId } = req.params;

  if (!(await hasPermission(user.id, "delete_album", albumId, groupId)))
    return res.status(403).json({
      error: "Forbidden",
    });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Fetch photo ids for filesystem cleanup
    const [photos] = await conn.execute(
      `SELECT id FROM groupphotos.photos WHERE album_id = ?`,
      [albumId],
    );

    await conn.execute(`DELETE FROM groupphotos.photos WHERE album_id = ?`, [
      albumId,
    ]);

    await conn.execute(
      `DELETE FROM groupphotos.roles_linked_to_albums WHERE album_id = ?`,
      [albumId],
    );

    await conn.execute(`DELETE FROM groupphotos.albums WHERE id = ?`, [
      albumId,
    ]);

    // Best-effort filesystem cleanup
    for (const p of photos) {
      try {
        fs.unlinkSync(path.join(BASE_DIR, "fulls", String(p.id)));
        fs.unlinkSync(path.join(BASE_DIR, "thumbnails", String(p.id)));
        fs.unlinkSync(path.join(BASE_DIR, "previews", String(p.id)));
      } catch (e) {
        console.log(e);
      }
    }

    await conn.commit();

    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({
      error: "Failed to delete album",
    });
  } finally {
    conn.release();
  }
});

module.exports = router;
