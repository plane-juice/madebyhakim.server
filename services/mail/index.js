const { createRequire } = require("module");
const path = require("path");

const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../router/package.json"),
);
const { Resend } = requireFromRouter("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

async function sendMail({ to, subject, html, text }) {
  if (!to || !subject || (!html && !text)) {
    throw new Error("Missing required email fields.");
  }

  const { data, error } = await resend.emails.send({
    from: process.env.MAIL_FROM,
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
    text,
  });

  if (error) {
    console.error("[MAIL] Failed:", error);
    throw new Error("Email delivery failed.");
  }

  console.log(`[MAIL] Sent: ${data.id}`);

  return data;
}

module.exports = { sendMail };
