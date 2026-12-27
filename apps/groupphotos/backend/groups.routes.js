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
const pool = require("../../../../services/sql");
const { getUserFromSession: getUser } = require("../../www/backend/auth.js");
const { canViewAlbum, hasPermission } = require("./permissions.js");
const storage = require("../../../services/storage");
const BASE_DIR = storage.resolve("groupPhotos");

/* ---------------- helpers ---------------- */

async function isGroupOwner(userId, groupId) {
  const [[row]] = await pool.execute(
    `SELECT 1 FROM groupphotos.\`groups\`
         WHERE id = ? AND owner_id = ? `,
    [groupId, userId],
  );

  return !!row;
}
async function isGroupMember(userId, groupId) {
  const [[row]] = await pool.execute(
    `SELECT 1 FROM groupphotos.users_linked_to_groups
         WHERE user_id = ? AND group_id = ?`,
    [userId, groupId],
  );

  return !!row;
}

router.get("/group_photos/groups", async (req, res) => {
  const { id, signed_in } = await getUser(req.cookies.session, res);
  if (signed_in == false)
    return res.status(401).json({ error: "You must be logged in" });

  const [groups] = await pool.execute(
    `
           SELECT pg.id, pg.name
FROM groupphotos.\`groups\` pg
JOIN groupphotos.users_linked_to_groups ulg
ON ulg.group_id = pg.id
WHERE ulg.user_id = ?
            `,
    [id],
  );
  return res.json(groups);
});
router.get("/group_photos/:groupId", async (req, res) => {
  const user = await getUser(req.cookies.session, res);
  if (!user.signed_in)
    return res.status(401).json({ error: "Unauthenticated" });
  const groupId = req.params.groupId;
  if (!(await isGroupMember(user.id, groupId))) return;
  if (await isGroupOwner(user.id, groupId)) {
    const [albums] = await pool.execute(
      `SELECT a.id, a.name
   FROM groupphotos.albums a
   WHERE a.group_id = ?
   `,
      [groupId],
    );

    res.json(albums);
  } else {
    const [albums] = await pool.execute(
      `SELECT a.id, a.name
   FROM groupphotos.users_linked_to_roles ulr
   JOIN groupphotos.roles_linked_to_albums rla
   ON rla.role_id = ulr.role_id 
   JOIN groupphotos.albums a
   ON a.id = rla.album_id
   WHERE ulr.group_id = ? AND ulr.user_id = ?  
   `,
      [groupId, user.id],
    );
    res.json(albums);
  }
});

router.post(
  "/group_photos/create_group",
  upload.single("pfp"),
  async (req, res) => {
    const user = await getUser(req.cookies.session, res);
    if (!user.signed_in)
      return res.status(401).json({ error: "Unauthenticated" });

    const body = req.body;
    const name = body.name || "new group";
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [groupResult] = await conn.execute(
        `INSERT INTO groupphotos.\`groups\` (owner_id, name, created_at) VALUES (?, ?, ?)`,
        [user.id, name, Date.now()],
      );
      const groupId = groupResult.insertId;

      await conn.execute(
        `INSERT INTO groupphotos.users_linked_to_groups (user_id, group_id, joined_at) VALUES (?, ?, ?)`,
        [user.id, groupId, Date.now()],
      );

      const [roleResult] = await conn.execute(
        `INSERT INTO groupphotos.roles (group_id, name) VALUES (?, NULL)`,
        [groupId],
      );
      await conn.execute(
        `INSERT INTO groupphotos.users_linked_to_roles (user_id, role_id, group_id, given_at) VALUES (?,?,?,FLOOR(UNIX_TIMESTAMP(UTC_TIMESTAMP(3)) * 1000))`,
        [user.id, roleResult.insertId, groupId],
      );

      try {
        await savePfp({
          baseDir: path.join(BASE_DIR, "system/grouppfp"),
          id: groupId,
          file: req.file,
        });
      } catch (e) {
        if (e.message === "INVALID_IMAGE") {
          await conn.rollback();
          return res.status(400).json({ error: "PFP must be an image" });
        }
        throw e;
      }
      await conn.commit();
      res.json({ success: true, group_id: groupId });
    } catch (err) {
      await conn.rollback();
      console.error(err);
      res.status(500).json({ error: "Failed to create group" });
    } finally {
      conn.release();
    }
  },
);
router.post(
  "/group_photos/:groupId/pfp",
  upload.single("pfp"),
  async (req, res) => {
    const user = await getUser(req.cookies.session, res);
    if (!user.signed_in)
      return res.status(401).json({ error: "You must be logged in" });

    const { groupId } = req.params;

    if (!(await hasPermission(user.id, "modify_group", null, groupId)))
      return res.status(403).json({
        error: "Only the group owner can change the group picture",
      });

    try {
      await savePfp({
        baseDir: path.join(BASE_DIR, "system/grouppfp"),
        id: groupId,
        file: req.file,
      });

      res.json({ success: true });
    } catch (err) {
      if (err.message === "INVALID_IMAGE") {
        return res.status(400).json({
          error: "Profile picture must be an image",
        });
      }
      throw err;
    }
  },
);

router.delete("/group_photos/:groupId/member/:userId", async (req, res) => {
  const user = await getUser(req.cookies.session, res);
  if (!user.signed_in)
    return res.status(401).json({ error: "You must be logged in" });

  const { groupId, userId } = req.params;
  if (String(user.id) === String(userId)) {
    if (!(await isGroupOwner(user.id, groupId)))
      return res.status(403).json({
        error: "Only the group owner can remove members",
      });
  } else {
    if (!(await hasPermission(user.id, "kick_members", null, groupId)))
      return res.status(403).json({
        error: "Forbidden",
      });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.execute(
      `
                DELETE FROM groupphotos.users_linked_to_roles
                WHERE user_id = ?
                  AND role_id IN (
                      SELECT id FROM groupphotos.roles WHERE group_id = ?
                  )
                `,
      [userId, groupId],
    );

    await conn.execute(
      `
                DELETE FROM groupphotos.users_linked_to_groups
                WHERE user_id = ? AND group_id = ?
                `,
      [userId, groupId],
    );

    await conn.commit();

    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({
      error: "Failed to remove member",
    });
  } finally {
    conn.release();
  }
});
router.delete("/group_photos/:groupId", async (req, res) => {
  const user = await getUser(req.cookies.session, res);
  if (!user.signed_in)
    return res.status(401).json({ error: "You must be logged in" });

  const { groupId } = req.params;

  if (!(await isGroupOwner(user.id, groupId)))
    return res.status(403).json({
      error: "Only the group owner can delete the group",
    });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Fetch photo ids for filesystem cleanup
    const [photos] = await conn.execute(
      `
            SELECT p.id
            FROM groupphotos.photos p
            JOIN groupphotos.albums a ON a.id = p.album_id
            WHERE a.group_id = ?
            `,
      [groupId],
    );

    await conn.execute(
      `
            DELETE p FROM groupphotos.photos p
            JOIN groupphotos.albums a ON a.id = p.album_id
            WHERE a.group_id = ?
            `,
      [groupId],
    );

    await conn.execute(
      `DELETE FROM groupphotos.roles_linked_to_albums
             WHERE album_id IN (
                 SELECT id FROM groupphotos.albums WHERE group_id = ?
             )`,
      [groupId],
    );

    await conn.execute(`DELETE FROM groupphotos.albums WHERE group_id = ?`, [
      groupId,
    ]);

    await conn.execute(
      `DELETE FROM groupphotos.users_linked_to_roles
             WHERE group_id = ?`,
      [groupId],
    );

    await conn.execute(
      `DELETE FROM groupphotos.users_linked_to_groups
             WHERE group_id = ?`,
      [groupId],
    );

    await conn.execute(`DELETE FROM groupphotos.roles WHERE group_id = ?`, [
      groupId,
    ]);

    await conn.execute(`DELETE FROM groupphotos.\`groups\` WHERE id = ?`, [
      groupId,
    ]);

    // Best-effort filesystem cleanup
    for (const p of photos) {
      try {
        fs.unlinkSync(path.join(BASE_DIR, "fulls", String(p.id)));
        fs.unlinkSync(path.join(BASE_DIR, "thumbnails", String(p.id)));
        fs.unlinkSync(path.join(BASE_DIR, "previews", String(p.id)));
      } catch (e) {
        console.error(e);
      }
    }

    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({
      error: "Failed to delete group",
    });
  } finally {
    conn.release();
  }
});

module.exports = router;
