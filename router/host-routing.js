const path = require("path");

const notFoundPage = path.join(__dirname, "404", "index.html");

function normalizeDomain(domain) {
  if (typeof domain !== "string") return "";
  return domain.trim().toLowerCase().replace(/\.$/, "");
}

function assertWebsiteDomainConfigured(domain = process.env.WEBSITE_DOMAIN) {
  if (!normalizeDomain(domain)) {
    throw new Error(
      "WEBSITE_DOMAIN is required. Set it to the base domain (for example, example.com) in apps/.env.",
    );
  }
}

function sendNotFoundPage(req, res, next) {
  res.status(404).sendFile(notFoundPage, (error) => {
    if (error) next(error);
  });
}

module.exports = {
  assertWebsiteDomainConfigured,
  notFoundPage,
  normalizeDomain,
  sendNotFoundPage,
};
