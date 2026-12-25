const pool = require("../../../services/sql/index.js");
const {
  createUniqueToken,
  getUserIdFromSession,
  getUser,
} = require("./api/auth.js");
const { sendMail } = require("../../../services/mail/index.js");
const { createRequire } = require("module");
const path = require("path");
const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../../../router/package.json"),
);
const bcrypt = requireFromRouter("bcryptjs");
const multer = requireFromRouter("multer");
const fs = require("fs");

const { ensureDirectory } = require("../../../services/storage/index.js");
const PFPPath = ensureDirectory("Accounts", "profile_pictures");
const PendingSignUps = {};
const SignUpsInProgress = new Set();
const timeFormat = (date) =>
  date.toLocaleString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    year: "numeric",
    month: "short",
    day: "numeric",
  });

const uploadPFP = multer({
  limits: { fileSize: 256 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "image/jpeg") {
      return cb(new Error("Only JPEG images allowed"));
    }
    cb(null, true);
  },
});

module.exports = (router) => {
  router.post("/api/SignIn", async (req, res) => {
    if (!req.body.email || !req.body.password)
      return res.status(400).json({ error: "Email and password are required" });
    const [rows] = await pool.execute(
      "SELECT id, password_hash, email, handle FROM api_users WHERE email = ? LIMIT 1",
      [req.body.email],
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const user = rows[0];
    const passwordMatches = await bcrypt.compare(
      req.body.password,
      user.password_hash,
    );

    if (!passwordMatches) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    res.cookie("session", await createUniqueToken(user.id), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 20 * 24 * 60 * 60 * 1000,
      path: "/",
      domain: process.env.WEBSITE_DOMAIN,
    });

    return res.json({
      ok: true,
      user: { email: user.email, handle: user.handle },
    });
  });

  router.post("/api/SignUp", async (req, res) => {
    let signupEmail;

    try {
      const { email, password } = req.body || {};

      if (!email || !password)
        return res
          .status(400)
          .json({ error: "Email and password are required" });

      const pending = PendingSignUps[email];
      if (pending && pending.expires > new Date()) {
        if (pending.password !== password)
          return res.status(400).json({ error: "Sign up already pending" });

        return res.json({ ok: true });
      }
      if (pending) delete PendingSignUps[email];

      if (SignUpsInProgress.has(email))
        return res
          .status(409)
          .json({ error: "A code request is already in progress" });
      SignUpsInProgress.add(email);
      signupEmail = email;

      const [rows] = await pool.execute(
        "SELECT 1 FROM api_users WHERE email = ? LIMIT 1",
        [email],
      );

      if (rows.length > 0)
        return res.status(400).json({ error: "Account already registered" });

      // Generate 6-digit code
      const code = Math.floor(100000 + Math.random() * 900000);

      const sentAt = new Date();
      const expiresAt = new Date(sentAt.getTime() + 60 * 60 * 1000);

      const mailOptions = {
        to: email,
        subject: "Your authentication code",
        text: `
Your authentication code is:

${code}

Sent at: ${timeFormat(sentAt)}
Expires at: ${timeFormat(expiresAt)}

If you did not request this code, you can safely ignore this email.
`,
        html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.5;">
          <h2>Your authentication code</h2>
          <p>Use the code below to complete your sign-in:</p>
          <div style="font-size:24px;font-weight:bold;letter-spacing:4px;margin:16px 0;">
            ${code}
          </div>
          <p><strong>Sent at:</strong> ${timeFormat(sentAt)}</p>
          <p><strong>Expires in:</strong> 1 hour</p>
          <hr />
          <p style="font-size:12px;color:#666;">
            If you did not request this code, you can safely ignore this email.
          </p>
        </div>
      `,
      };

      // Send email (catch SMTP errors)
      await sendMail(mailOptions);

      // Store pending signup AFTER successful send
      PendingSignUps[email] = {
        code,
        password,
        expires: expiresAt,
      };

      setTimeout(() => {
        if (PendingSignUps[email]?.code === code) delete PendingSignUps[email];
      }, expiresAt.getTime() - sentAt.getTime());

      return res.json({ ok: true });
    } catch (err) {
      console.error("SignUp error:", err);

      return res
        .status(500)
        .json({ error: "Something went wrong. Try again." });
    } finally {
      if (signupEmail) SignUpsInProgress.delete(signupEmail);
    }
  });

  router.post("/api/ConfirmSignUp", async (req, res) => {
    try {
      const { email, code } = req.body || {};

      if (!email || !code)
        return res.status(400).json({ error: "Missing required fields" });

      const pending = PendingSignUps[email];

      if (!pending || pending.expires < new Date())
        return res.status(400).json({ error: "No pending signup found" });

      if (pending.code !== Number(code))
        return res.status(400).json({ error: "Invalid code" });

      const { password } = pending;

      delete PendingSignUps[email];

      let handle;
      let uniqueHandle = false;
      while (!uniqueHandle) {
        handle =
          "new_user" + Math.floor(Math.random() * 9000000000 + 1000000000);
        const [rows] = await pool.execute(
          "SELECT handle FROM api_users WHERE handle = ?",
          [handle],
        );
        uniqueHandle = rows.length == 0;
      }

      const [result] = await pool.execute(
        "INSERT INTO api_users (email, password_hash, handle, display_name,created_at) VALUES (?, ?, ?, ?,UTC_TIMESTAMP(3))",
        [email, await bcrypt.hash(password, 10), handle, "New user"],
      );

      res.cookie("session", await createUniqueToken(result.insertId), {
        httpOnly: true,
        secure: true, // true in production (HTTPS)
        sameSite: "lax", // or "strict"
        maxAge: 14 * 24 * 60 * 60 * 1000, // 14 days
        path: "/",
        domain: process.env.WEBSITE_DOMAIN,
      });
      return res.json({ ok: true });
    } catch (err) {
      console.error("ConfirmSignUp error:", err);
      return res.status(500).json({ error: "Something went wrong" });
    }
  });

  router.post("/api/GetUser", async (req, res) => {
    const userData = await getUser(req.body.userId);
    if (!userData.signed_in)
      return res.status(404).json({ error: "User not found" });

    const data = userData;

    return res.json(data);
  });

  router.post("/api/Me", async (req, res) => {
    if (!req.cookies.session)
      return res.status(404).json({ error: "Unauthenticated" });
    const session = await getUserIdFromSession(req.cookies.session, res);
    if (!session) return res.status(404).json({ error: "Unauthenticated" });

    const userData = await getUser(session.userId);
    if (userData.signed_in === false)
      return res.status(404).json({ error: "User not found" });

    return res.json(userData);
  });

  router.get("/api/GetPFP/:UserHandle", async (req, res) => {
    const UserHandle = req.params.UserHandle;
    const imagePath = path.join(PFPPath, UserHandle + ".jpg");
    res.sendFile(imagePath, (err) => {
      if (err) {
        res.status(404).send("Image not found");
      }
    });
  });
  router.post("/api/UploadPFP", async (req, res) => {
    uploadPFP.single("pfp")(req, res, async (err) => {
      // 1️⃣ Multer errors
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res
            .status(400)
            .json({ error: "Image too large (Max. 256 KiB)" });
        }
        return res.status(400).json({ error: err.message });
      }

      // 2️⃣ Custom fileFilter errors
      if (err) {
        return res.status(400).json({ error: err.message });
      }
      // 3️⃣ Your async logic
      try {
        const cookie = req.cookies.session;
        if (!cookie) return res.status(401).json({ error: "Not signed in" });

        const [rows] = await pool.execute(
          `SELECT u.handle
         FROM api_sessions s
         JOIN api_users u ON s.user_id = u.id
         WHERE s.token = ?`,
          [cookie],
        );

        if (rows.length === 0)
          return res.status(401).json({ error: "Invalid session" });
        if (!req.file)
          return res.status(400).json({ error: "No file uploaded" });

        const handle = rows[0].handle;
        const targetPath = path.join(PFPPath, `${handle}.jpg`);

        // Delete old image
        if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);

        // Save new image
        fs.writeFileSync(targetPath, req.file.buffer);

        return res.json({ success: true });
      } catch (e) {
        console.error(e);
        return res.status(500).json({ error: "Upload failed", e });
      }
    });
  });
  router.post("/api/LogOut", async (req, res) => {
    res.cookie("session", "exp", {
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
      maxAge: 0,
      path: "/",
      domain: process.env.WEBSITE_DOMAIN,
    });
    const cookie = req.cookies.session;
    if (cookie)
      await pool.execute(
        `DELETE FROM api_sessions WHERE api_sessions.token = ?`,
        [cookie],
      );
    return res.sendStatus(200);
  });
};
