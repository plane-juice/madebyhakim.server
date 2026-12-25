const { createRequire } = require("module");
const path = require("path");
const pool = require("../../../services/sql");
const crypto = require("crypto");
const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../../router/package.json"),
);
const bcrypt = requireFromRouter("bcryptjs");

async function createUniqueToken(userId, conn = pool) {
  let token;
  let exists = true;

  while (exists) {
    token = crypto.randomBytes(32).toString("hex");
    const [rows] = await conn.execute(
      "SELECT 1 FROM api_sessions WHERE token = ? LIMIT 1",
      [token],
    );
    exists = rows.length > 0;
  }

  await conn.execute(
    `INSERT INTO api_sessions (token, user_id, created_at, last_used)
     VALUES (?, ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))`,
    [token, userId],
  );

  return token;
}

async function getUserIdFromSession(cookie, res) {
  if (!cookie) return null;

  const [rows] = await pool.execute(
    `SELECT
       user_id,
       last_used < UTC_TIMESTAMP(3) - INTERVAL 14 DAY AS expired,
       created_at < UTC_TIMESTAMP(3) - INTERVAL 7 DAY AS needs_rotation,
       last_used < UTC_TIMESTAMP(3) - INTERVAL 1 DAY AS needs_touch
     FROM api_sessions
     WHERE token = ?
     LIMIT 1`,
    [cookie],
  );
  if (rows.length === 0) return null;

  const session = rows[0];
  if (session.expired) {
    await pool.execute("DELETE FROM api_sessions WHERE token = ?", [cookie]);
    return null;
  }

  if (session.needs_rotation) {
    const conn = await pool.getConnection();
    let refreshedToken;
    try {
      await conn.beginTransaction();
      await conn.execute("DELETE FROM api_sessions WHERE token = ?", [cookie]);
      refreshedToken = await createUniqueToken(session.user_id, conn);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
    res.cookie("session", refreshedToken, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 14 * 24 * 60 * 60 * 1000,
      path: "/",
      domain: process.env.WEBSITE_DOMAIN,
    });
    return { userId: session.user_id };
  }

  if (session.needs_touch) {
    await pool.execute(
      "UPDATE api_sessions SET last_used = UTC_TIMESTAMP(3) WHERE token = ?",
      [cookie],
    );
  }

  return { userId: session.user_id };
}

async function getUser(userId) {
  if (userId == null) return null;
  const [rows] = await pool.execute(
    `SELECT id, handle, display_name, created_at
     FROM api_users
     WHERE id = ?
     LIMIT 1`,
    [userId],
  );
  if (rows.length === 0) return null;

  return { ...rows[0], signed_in: true };
}

async function getUserFromSession(cookie, res) {
  const session = await getUserIdFromSession(cookie, res);
  if (!session) return { signed_in: false };

  return (await getUser(session.userId)) || { signed_in: false };
}

async function checkAccountPassword(userId, password) {
  const [rows] = await pool.execute(
    "SELECT password_hash FROM api_users WHERE id = ? LIMIT 1",
    [userId],
  );
  if (rows.length === 0) return false;
  return bcrypt.compare(password, rows[0].password_hash);
}

module.exports = {
  createUniqueToken,
  getUserIdFromSession,
  getUser,
  getUserFromSession,
  checkAccountPassword,
};
