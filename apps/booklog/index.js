const fs = require("fs");
const path = require("path");
const { createRequire } = require("module");
const crypto = require("crypto");
const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../router/package.json"),
);
const bcrypt = requireFromRouter("bcryptjs");
const multer = requireFromRouter("multer");
const mime = requireFromRouter("mime-types");
const FileType = requireFromRouter("file-type");
const {
  getUserFromSession,
  checkAccountPassword,
} = require("../www/backend/auth.js");
const pool = require("../../services/sql/index.js").booklog;

const {
  readFileBuffer,
  writeFileBuffer,
  removeDir,
  libraryFolder,
} = require("./file.js");

/* ───────────────────────────── CONFIG ───────────────────────────── */

const TOKEN_MAX_AGE = 6 * 60 * 1000;

const borrowVideoData = {
  maxPictureSize: 1,
  fps: 30,
  ImagesPerVideo: 60,
};
const storage = multer.memoryStorage();
const upload = multer({ storage });
/* ───────────────────────────── HELPERS ───────────────────────────── */

function normalizeId(v) {
  return String(v).replace(/\D/g, "");
}

function hasPermission(library, perm) {
  console.log(library);
  if (!library.permissions_without_password) return false;
  return library.permissions_without_password.split(",").includes(perm);
}

async function getLibraryIdFromCookie(req) {
  const token = req.cookies?.LibraryToken;
  if (!token) return null;

  const now = Date.now();

  const [[session]] = await pool.execute(
    "SELECT * FROM booklog_library_sessions WHERE token = ?",
    [token],
  );
  if (!session) return null;

  if (now - session.last_seen > TOKEN_MAX_AGE || session.ip !== req.ip) {
    await pool.execute("DELETE FROM booklog_library_sessions WHERE token = ?", [
      token,
    ]);
    return null;
  }

  await pool.execute(
    "UPDATE booklog_library_sessions SET last_seen = ? WHERE token = ?",
    [now, token],
  );

  return session.library_id;
}

function isValidHttpUrl(str) {
  try {
    const u = new URL(str);
    return ["http:", "https:"].includes(u.protocol);
  } catch {
    return false;
  }
}

/* ───────────────────────────── MODULE ───────────────────────────── */

module.exports = (app) => {
  /* ───────────── AUTH ───────────── */

  app.post("/Library/RequestCookie", async (req, res) => {
    const { LibName, libPassword } = req.body;

    const [[library]] = await pool.execute(
      "SELECT * FROM booklog_libraries WHERE name = ?",
      [LibName],
    );

    if (!library) return res.status(404).json({ error: "Library not found" });

    if (!(await bcrypt.compare(libPassword, library.password_hash)))
      return res.status(401).json({ error: "Invalid password" });

    await pool.execute(
      "DELETE FROM booklog_library_sessions WHERE last_seen < ?",
      [Date.now() - TOKEN_MAX_AGE],
    );

    const [[existing]] = await pool.execute(
      "SELECT * FROM booklog_library_sessions WHERE library_id = ?",
      [library.id],
    );

    if (existing && existing.ip !== req.ip)
      return res.status(403).json({ error: "Library already in use" });

    if (existing)
      await pool.execute(
        "DELETE FROM booklog_library_sessions WHERE token = ?",
        [existing.token],
      );

    const token = crypto.randomBytes(32).toString("hex");

    await pool.execute(
      "INSERT INTO booklog_library_sessions VALUES (?, ?, ?, ?)",
      [token, library.id, req.ip, Date.now()],
    );

    res.cookie("LibraryToken", token, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
    });

    res.json({ TOKEN_MAX_AGE, borrowVideoData });
  });

  app.post("/Library/SwitchCookie", async (req, res) => {
    try {
      const libraryId = await getLibraryIdFromCookie(req);
      if (!libraryId)
        return res.status(401).json({ error: "Invalid or missing session" });
      res.json({
        success: true,
        TOKEN_MAX_AGE,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  /* ───────────── ADD BOOK ───────────── */

  app.post("/Library/AddBook", upload.single("cover"), async (req, res) => {
    const conn = await pool.getConnection();

    try {
      const libraryId = await getLibraryIdFromCookie(req);
      if (!libraryId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Parse data safely
      let data;
      try {
        data = JSON.parse(req.body.data);
      } catch {
        return res.status(400).json({ error: "Invalid JSON body" });
      }

      const {
        id,
        title,
        genres = [],
        authors = [],
        password,
        cover,
        description,
      } = data;
      const bookId = normalizeId(id);

      // Load library
      const [[library]] = await conn.execute(
        "SELECT *, CAST(permissions_without_password AS CHAR) AS permissions_without_password_str FROM booklog_libraries WHERE id = ?",
        [libraryId],
      );

      if (!library) {
        return res.status(404).json({ error: "Library not found" });
      }

      // Permission check
      const ok =
        hasPermission(library, "add_book") ||
        (password &&
          library.password_hash &&
          (await bcrypt.compare(password, library.password_hash)));

      if (!ok) {
        return res.status(401).json({ error: "Incorrect password" });
      }

      // Check existence
      const [[exists]] = await conn.execute(
        `SELECT 1
         FROM booklog_books
         WHERE library_id = ? AND book_id_in_library = ?`,
        [libraryId, bookId],
      );

      if (exists) {
        return res.status(409).json({ error: "Book already exists" });
      }

      // Resolve cover buffer
      let coverBuffer;

      if (req.file?.buffer) {
        coverBuffer = req.file.buffer;
      } else if (cover) {
        if (!isValidHttpUrl(cover)) {
          return res.status(400).json({ error: "Invalid cover URL" });
        }

        const r = await fetch(cover);
        if (!r.ok) {
          return res.status(400).json({ error: "Failed to fetch cover" });
        }

        coverBuffer = Buffer.from(await r.arrayBuffer());
      } else {
        return res.status(400).json({ error: "Missing cover" });
      }

      // Write file FIRST
      const coverPath = `${library.name}/${bookId}/cover.jpg`;
      await writeFileBuffer(coverPath, coverBuffer);

      // DB transaction
      await conn.beginTransaction();

      await conn.execute(
        `INSERT INTO booklog_books (
          library_id,
          title,
          genres,
          authors,
          available,
          hasEbook,
          created_at,
          book_id_in_library,
          description
        ) VALUES (?, ?, ?, ?, 1, 0,FLOOR(UNIX_TIMESTAMP(UTC_TIMESTAMP(3)) * 1000), ?, ?)`,
        [
          libraryId,
          title,
          genres.join(","),
          authors.join(","),
          bookId,
          description ?? "None",
        ],
      );

      await conn.commit();

      return res.json({ success: true });
    } catch (e) {
      await conn.rollback().catch(() => {});
      console.error("AddBook failed:", e);

      return res.status(500).json({
        error: "Failed to add book",
      });
    } finally {
      conn.release();
    }
  });
  /* ----------------- REMOVE BOOK ----------------- */
  app.post("/Library/RemoveBook", async (req, res) => {
    const libraryId = await getLibraryIdFromCookie(req);
    if (!libraryId) return res.status(401).json({ error: "Not authenticated" });
    let images;
    const { id, password } = req.body;
    const bookId = normalizeId(id);

    const [[library]] = await pool.execute(
      "SELECT *, CAST(permissions_without_password AS CHAR) AS permissions_without_password_str FROM booklog_libraries WHERE id = ?",
      [libraryId],
    );

    if (
      !hasPermission(library, "remove_book") &&
      !(password && (await bcrypt.compare(password, library.password_hash)))
    )
      return res.status(401).json({ error: "Incorrect password" });
    removeDir(`${library.name}/${bookId}`);
    await pool.execute(
      "DELETE FROM booklog_books WHERE library_id=? AND book_id_in_library=?",
      [libraryId, bookId],
    );
    return res.json({ success: true });
  });

  /* ───────────── BORROW ───────────── */

  app.post(
    "/Library/Borrow",
    upload.fields([{ name: "photos" }, { name: "video", maxCount: 1 }]),
    async (req, res) => {
      const libraryId = await getLibraryIdFromCookie(req);
      if (!libraryId)
        return res.status(401).json({ error: "Not authenticated" });

      const { id, password } = JSON.parse(req.body.data);
      const bookId = normalizeId(id);

      // ⬇️ object-based files
      const photos = req.files?.photos;
      const videos = req.files?.video;

      if (!Array.isArray(photos) || photos.length === 0) {
        return res.status(400).json({ error: "No photos uploaded" });
      }

      if (!Array.isArray(videos) || videos.length !== 1) {
        return res.status(400).json({ error: "Exactly one video is required" });
      }

      const videoFile = videos[0];

      // ───────────────────────
      // Validate image files
      // ───────────────────────
      await Promise.all(
        photos.map(async (file) => {
          const type = await FileType.fromBuffer(file.buffer);
          if (
            !type ||
            !["image/jpeg", "image/png", "image/webp"].includes(type.mime)
          ) {
            throw new Error("Invalid image file type");
          }

          const maxImgBytes = borrowVideoData.maxPictureSize * 1024 * 1024;
          if (file.size > maxImgBytes) {
            throw new Error("Image exceeds max size");
          }
        }),
      );

      // ───────────────────────
      // Validate video file
      // ───────────────────────
      const videoType = await FileType.fromBuffer(videoFile.buffer);
      if (!videoType || videoType.mime !== "video/webm") {
        return res.status(400).json({ error: "Invalid video format" });
      }

      const maxVideoBytes =
        borrowVideoData.maxPictureSize * photos.length * 1024 * 1024;

      if (videoFile.size > maxVideoBytes) {
        return res.status(400).json({ error: "Video exceeds allowed size" });
      }

      const [[library]] = await pool.execute(
        "SELECT *, CAST(permissions_without_password AS CHAR) AS permissions_without_password_str FROM booklog_libraries WHERE id = ?",
        [libraryId],
      );

      if (
        !hasPermission(library, "borrow_book") &&
        !(password && (await bcrypt.compare(password, library.password_hash)))
      ) {
        return res.status(401).json({ error: "Incorrect password" });
      }

      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        const [[book]] = await conn.execute(
          "SELECT * FROM booklog_books WHERE book_id_in_library = ? AND library_id = ? FOR UPDATE",
          [bookId, libraryId],
        );

        if (!book || !book.available) throw new Error("Book unavailable");

        await conn.execute(
          "UPDATE booklog_books SET available = 0 WHERE book_id_in_library = ? AND library_id = ?",
          [bookId, libraryId],
        );

        const start = Date.now();

        await conn.execute(
          "INSERT INTO booklog_borrow_history (book_id_in_library, library_id, start) VALUES (?, ?, ?)",
          [bookId, libraryId, start],
        );

        // ───────────────────────
        // Store video ONLY
        // ───────────────────────
        await writeFileBuffer(
          `${library.name}/${bookId}/videos/${start}.webm`,
          videoFile.buffer,
        );

        await conn.commit();
        res.json({ success: true });
      } catch (e) {
        await conn.rollback();
        res.status(400).json({ error: e.message });
      } finally {
        conn.release();
      }
    },
  );

  /* ───────────── RETURN ───────────── */

  app.post("/Library/Return", async (req, res) => {
    const libraryId = await getLibraryIdFromCookie(req);
    if (!libraryId) return res.status(401).json({ error: "Not authenticated" });

    const { id, password, review } = req.body;
    const bookId = normalizeId(id);

    const [[library]] = await pool.execute(
      "SELECT *, CAST(permissions_without_password AS CHAR) AS permissions_without_password_str FROM booklog_libraries WHERE id = ?",
      [libraryId],
    );

    if (
      !hasPermission(library, "return_book") &&
      !(password && (await bcrypt.compare(password, library.password_hash)))
    )
      return res.status(401).json({ error: "Incorrect passwordd" });

    const now = Date.now();
    const rating = review?.rating == null ? null : Number(review.rating);
    const reviewText =
      typeof review?.text === "string" ? review.text.trim().slice(0, 5000) : null;

    if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
      return res.status(400).json({ error: "Rating must be between 1 and 5" });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [[activeBorrow]] = await conn.execute(
        `SELECT id
         FROM booklog_borrow_history
         WHERE book_id_in_library = ? AND library_id = ? AND end IS NULL
         ORDER BY start DESC
         LIMIT 1
         FOR UPDATE`,
        [bookId, libraryId],
      );

      if (!activeBorrow) {
        await conn.rollback();
        return res.status(409).json({ error: "No active borrow found" });
      }

      await conn.execute(
        `UPDATE booklog_borrow_history
         SET end = ?, rating = ?, review_text = ?
         WHERE id = ?`,
        [now, rating, reviewText, activeBorrow.id],
      );

      await conn.execute(
        "UPDATE booklog_books SET available = 1 WHERE book_id_in_library = ? AND library_id = ?",
        [bookId, libraryId],
      );

      await conn.commit();
      res.json({ success: true });
    } catch (err) {
      await conn.rollback();
      console.error("Return error:", err);
      res.status(500).json({ error: "Failed to return book" });
    } finally {
      conn.release();
    }
  });
  /*----------------- UPDATE LIBRARY ----------------- */

  app.post("/Library/UpdateLibrarySettings", async (req, res) => {
    const libraryId = await getLibraryIdFromCookie(req);
    if (!libraryId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const { password, perms = {} } = req.body;
    const [[library]] = await pool.execute(
      `SELECT permissions_without_password,password_hash FROM booklog_libraries WHERE id = ?`,
      [libraryId],
    );
    if (!library) return res.status(404).json({ error: "Library not found" });
    if (!(password && (await bcrypt.compare(password, library.password_hash))))
      return res.status(401).json({ error: "Not authenticated" });
    // Convert stored SET string → JS Set
    const permissions = new Set(
      library.permissions_without_password
        ? library.permissions_without_password.split(",")
        : [],
    );

    for (const [key, value] of Object.entries(perms)) {
      if (value === true) {
        permissions.add(key);
      } else {
        permissions.delete(key);
      }
    }

    // Convert back to MySQL SET string
    const newPermissions = [...permissions].join(",");

    await pool.execute(
      `UPDATE booklog_libraries SET permissions_without_password = ? WHERE id = ?`,
      [newPermissions, libraryId],
    );

    res.json({ success: true, permissions: newPermissions });
  });

  app.post("/Library/EditLibraryInfo", async (req, res) => {
    const libraryId = await getLibraryIdFromCookie(req);
    if (!libraryId) return res.status(401).json({ error: "Not authenticated" });

    const { password, description } = req.body;
    const [[library]] = await pool.execute(
      "SELECT owner_id, password_hash FROM booklog_libraries WHERE id = ?",
      [libraryId],
    );
    if (!library) return res.status(404).json({ error: "Library not found" });

    const user = await getUserFromSession(req.cookies.session, res);
    const isOwner = user.signed_in && String(user.id) === String(library.owner_id);
    const validPassword =
      typeof password === "string" &&
      await bcrypt.compare(password, library.password_hash);

    if (!isOwner && !validPassword) {
      return res.status(401).json({ error: "Incorrect password" });
    }

    await pool.execute(
      "UPDATE booklog_libraries SET description = ? WHERE id = ?",
      [typeof description === "string" ? description.slice(0, 10000) : "", libraryId],
    );

    res.json({ success: true });
  });

  app.post("/Library/Rate", async (req, res) => {
    const libraryId = await getLibraryIdFromCookie(req);
    if (!libraryId) return res.status(401).json({ error: "Not authenticated" });

    const { id, rating } = req.body;
    const bookId = normalizeId(id);
    const numericRating = Number(rating);

    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: "Rating must be between 1 and 5" });
    }

    const [result] = await pool.execute(
      `UPDATE booklog_borrow_history
       SET rating = ?
       WHERE book_id_in_library = ? AND library_id = ? AND end IS NOT NULL
       ORDER BY end DESC
       LIMIT 1`,
      [numericRating, bookId, libraryId],
    );

    if (result.affectedRows === 0) {
      return res.status(409).json({ error: "No completed borrow found" });
    }

    res.json({ success: true });
  });

  /* ----------------- UPDATE BOOK ----------------- */
  app.post(
    "/Library/EditBook",
    upload.fields([
      { name: "cover", maxCount: 1 },
      { name: "Ebook", maxCount: 1 },
    ]),
    async (req, res) => {
      const libraryId = await getLibraryIdFromCookie(req);
      if (!libraryId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const [[library]] = await pool.execute(
        `SELECT permissions_without_password, password_hash,name FROM booklog_libraries WHERE id = ?`,
        [libraryId],
      );
      const {
        title,
        genres,
        authors,
        cover,
        description,
        id,
        password,
        ebook,
      } = await JSON.parse(req.body.data);

      if (
        !hasPermission(library, "edit_book") &&
        !(password && (await bcrypt.compare(password, library.password_hash)))
      )
        return res.status(401).json({ error: "Incorrect password" });
      const [[book]] = await pool.execute(
        `
    SELECT 
      b.*,
      b.book_id_in_library AS id
    FROM booklog_books b
    WHERE b.library_id = ?
      AND b.book_id_in_library = ?
    LIMIT 1
    `,
        [libraryId, id],
      );
      if (!book) return res.status(404).json({ error: "Book not found" });

      let coverBuffer;

      const coverFile = req.files?.cover?.[0];
      if (coverFile) {
        if (!coverFile.mimetype.startsWith("image/")) {
          return res.status(400).json({ error: "Invalid cover file type" });
        }
        coverBuffer = coverFile.buffer;
      } else if (cover) {
        if (!isValidHttpUrl(cover)) {
          return res.status(400).json({ error: "Invalid cover URL" });
        }
        const r = await fetch(cover);
        coverBuffer = Buffer.from(await r.arrayBuffer());
      }

      if (coverBuffer) {
        await writeFileBuffer(`${library.name}/${id}/cover.jpg`, coverBuffer);
      }

      // ---- EBOOK (pdf / epub / anything application/*) ----
      let ebookBuffer;
      let ebookExt = "bin";

      const ebookFile = req.files?.Ebook?.[0];
      if (ebookFile) {
        if (!ebookFile.mimetype.startsWith("application/")) {
          return res.status(400).json({ error: "Invalid ebook file type" });
        }

        ebookBuffer = ebookFile.buffer;

        // Try to keep extension if possible
        if (ebookFile.originalname.includes(".")) {
          ebookExt = ebookFile.originalname.split(".").pop().toLowerCase();
        }
      } else if (ebook) {
        if (!isValidHttpUrl(ebook)) {
          return res.status(400).json({ error: "Invalid Ebook URL" });
        }

        const r = await fetch(ebook);
        ebookBuffer = Buffer.from(await r.arrayBuffer());

        const contentType = r.headers.get("content-type");
        if (contentType?.startsWith("application/")) {
          const map = {
            "application/pdf": "pdf",
            "application/epub+zip": "epub",
          };
          ebookExt = map[contentType] || "bin";
        }
      }

      if (ebookBuffer) {
        await writeFileBuffer(`${library.name}/${id}/Ebook`, ebookBuffer);
        book.hasEbook = 1;
      }

      await pool.execute(
        `UPDATE booklog_books SET title=?,genres=?,authors=?,description=?,hasEbook=? WHERE library_id = ?
      AND book_id_in_library = ? `,
        [
          title ?? book.title,
          genres.join(",") ?? book.genres,
          authors.join(",") ?? book.authors,
          description ?? book.description,
          book.hasEbook,
          libraryId,
          id,
        ],
      );
      res.json({ success: true });
    },
  );

  /* ───────────── FILE SERVING ───────────── */

  app.get(/^\/Library\/Get\/(.+)/, async (req, res) => {
    try {
      const rel = decodeURIComponent(req.params[0]);

      const base = path.resolve(libraryFolder) + path.sep;
      const full = path.resolve(base, rel);

      if (!full.startsWith(base)) return res.sendStatus(403);
      if (!fs.existsSync(full)) return res.status(404).json({ full });
      if (fs.statSync(full).isDirectory()) return res.sendStatus(403);

      const buffer = await readFileBuffer(rel);

      let mimeType = mime.lookup(full) || "application/octet-stream";

      if (!path.extname(full)) {
        const t = await FileType.fromBuffer(buffer);
        if (t?.mime) mimeType = t.mime;
      }

      res.setHeader("Content-Type", mimeType);
      res.send(buffer);
    } catch (err) {
      console.error(err);
      res.sendStatus(500);
    }
  });

  app.get(/^\/Library\/GetLibrary\/(.+)/, async (req, res) => {
    try {
      const libraryName = req.params[0];

      if (!libraryName) {
        return res.status(400).json({ error: "Invalid library name" });
      }

      // 1️⃣ Get library ID once
      const [[library]] = await pool.execute(
        `SELECT id, name, description, created_at
         FROM booklog_libraries
         WHERE name = ?
         LIMIT 1`,
        [libraryName],
      );

      if (!library) {
        return res.status(404).json({ error: "Library not found" });
      }

      const libraryId = library.id;

      // 2️⃣ All books (always returned)
      const [books] = await pool.execute(
        `SELECT book_id_in_library AS id,authors,available,genres,title
       FROM booklog_books
       WHERE library_id = ?`,
        [libraryId],
      );

      // 3️⃣ Most popular books (only if borrowed at least once)
      const [mostPopular] = await pool.execute(
        `SELECT
         b.book_id_in_library AS id,
         COUNT(bh.id) AS popularity
       FROM booklog_books b
       JOIN booklog_borrow_history bh
         ON bh.book_id_in_library = b.book_id_in_library
        AND bh.library_id = b.library_id
       WHERE b.library_id = ?
       GROUP BY b.id
       HAVING popularity > 0
       ORDER BY popularity DESC
       LIMIT 10`,
        [libraryId],
      );

      // 4️⃣ Highest rated books (only if rated)
      const [highestRated] = await pool.execute(
        `SELECT
           b.book_id_in_library AS id,
           AVG(bh.rating) AS rating
         FROM booklog_books b
         JOIN booklog_borrow_history bh
           ON bh.book_id_in_library = b.book_id_in_library
          AND bh.library_id = b.library_id
         WHERE b.library_id = ?
           AND bh.rating IS NOT NULL
         GROUP BY b.id
         HAVING rating > 0
         ORDER BY rating DESC
         LIMIT 10`,
        [libraryId],
      );

      // 5️⃣ Response
      return res.json({
        library_name: library.name,
        description: library.description,
        created_at: library.created_at,
        books,
        mostPopular,
        highestRated,
      });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/library/GetBook/:libraryName/:bookId", async (req, res) => {
    const libraryName = req.params.libraryName;
    const bookIdInLibrary = normalizeId(req.params.bookId);

    if (!libraryName || !bookIdInLibrary) {
      return res.status(400).json({ error: "Invalid library name or book id" });
    }

    const [[{ id: libraryId }]] = await pool.execute(
      `SELECT id FROM booklog_libraries WHERE name = ?`,
      [libraryName],
    );

    if (!libraryId) {
      return res.status(400).json({ error: "Invalid library name" });
    }

    const [books] = await pool.execute(
      `
    SELECT 
      available, hasEbook,
       created_at, description
    FROM booklog_books 
    WHERE library_id = ?
      AND book_id_in_library = ?
    LIMIT 1
    `,
      [libraryId, bookIdInLibrary],
    );

    if (books.length === 0) {
      return res.status(404).json({ error: "Book not found" });
    }

    const [[stats]] = await pool.execute(
      `
    SELECT 
      COUNT(*) AS popularity,
      AVG(rating) AS rating,
      AVG(end - start) AS avgBorrowDuriation
    FROM booklog_borrow_history
    WHERE book_id_in_library = ?
      AND library_id = ?
    `,
      [bookIdInLibrary, libraryId],
    );

    const [history] = await pool.execute(
      `
    SELECT start, end, rating, review_text
    FROM booklog_borrow_history
    WHERE book_id_in_library = ?
      AND library_id = ?
    `,
      [bookIdInLibrary, libraryId],
    );

    res.json({
      ...books[0],
      history,
      popularity: stats.popularity ?? 0,
      rating: stats.rating ? Number(stats.rating.toFixed(2)) : null,
      avgBorrowDuriation: stats.avgBorrowDuriation || null,
    });
  });

  app.get("/Library/GetUserLibraries", async (req, res) => {
    const data = await getUserFromSession(req.cookies.session, res);

    const [ownedLibraries] = await pool.execute(
      `SELECT id FROM booklog_libraries WHERE owner_id = ?`,
      [data.id],
    );

    return res.json({ ownedLibraries });
  });
  /* ----------------- DELETE AND CREATE LIBRARIES ----------------- */
  app.post("/Library/CreateLibrary", async (req, res) => {
    const data = await getUserFromSession(req.cookies.session, res);
    req.body.name = req.body.name.trim();
    req.body.password = req.body.password.trim();
    if (!/^[A-Za-z0-9 ]+$/.test(req.body.name) || req.body.name.length == 0) {
      return res.status(400).json({
        error:
          "Library name can only include latin letters, spaces, and numbers",
      });
    }
    if (!data.signed_in) {
      return res.status(401).json({ error: "Not signed in" });
    }

    if (!req.body.name || !req.body.password) {
      return res.status(400).json({ error: "Missing name or password" });
    }

    // Check ownership limit
    const [ownedLibraries] = await pool.execute(
      `SELECT id FROM booklog_libraries WHERE owner_id = ?`,
      [data.id],
    );

    if (ownedLibraries.length > 0) {
      return res
        .status(403)
        .json({ error: "Maximum of one library reached (1)" });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 10);

    await pool.execute(
      `INSERT INTO booklog_libraries (owner_id, name, password_hash,created_at)
       VALUES (?, ?, ?,FLOOR(UNIX_TIMESTAMP(UTC_TIMESTAMP(3)) * 1000))`,
      [data.id, req.body.name, passwordHash],
    );
    await fs.promises.mkdir(path.join(libraryFolder, req.body.name), {
      recursive: true,
    });
    return res.json({ success: true });
  });
  app.post("/Library/RemoveLibrary", async (req, res) => {
    try {
      const { name, password } = req.body;
      if (!name || !password) {
        return res.status(400).json({ error: "Missing name or password" });
      }

      const [[library]] = await pool.execute(
        `SELECT id, password_hash FROM booklog_libraries
       WHERE owner_id = ? AND name = ?`,
        [data.id, name],
      );

      if (!library) {
        return res.status(403).json({ error: "You do not own this library" });
      }

      const valid =
        (await bcrypt.compare(password, library.password_hash)) ||
        (await checkAccountPassword(data.id, password));
      if (!valid) {
        return res.status(401).json({ error: "Invalid password" });
      }

      // Resolve and validate the filesystem path before modifying data.
      const resolvedPath = path.resolve(libraryFolder, name);
      const libraryRoot = path.resolve(libraryFolder) + path.sep;
      if (!resolvedPath.startsWith(libraryRoot)) {
        return res.status(400).json({ error: "Invalid library path" });
      }

      await pool.execute(`DELETE FROM booklog_libraries WHERE id = ?`, [
        library.id,
      ]);

      try {
        await fs.promises.rm(resolvedPath, { recursive: true, force: true });
      } catch (err) {
        console.error("Library database row deleted but filesystem cleanup failed:", err);
      }

      return res.json({ success: true });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
};
