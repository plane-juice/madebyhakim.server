const express = require("express");
const cookieParser = require("cookie-parser");
const fs = require("fs");
const path = require("path");
const wisp = require("@mercuryworkshop/wisp-js/server");
const {
  assertWebsiteDomainConfigured,
  normalizeDomain,
  sendNotFoundPage,
} = require("./host-routing");

const appsEnv = require("dotenv").config({
  path: path.resolve(__dirname, "../apps/.env"),
});
require("dotenv").config({
  path: path.resolve(__dirname, "../services/.env"),
});
require("dotenv").config({
  path: path.resolve(__dirname, "../source/nodejs (4)/nodejs/.env"),
});
assertWebsiteDomainConfigured();

const domain = normalizeDomain(process.env.WEBSITE_DOMAIN);
// Prefer the router's configured port over a generic PORT inherited by PM2.
const port = Number(appsEnv.parsed?.PORT ?? process.env.PORT);
const appsDirectory = path.resolve(__dirname, "../apps");
const servicesDirectory = path.resolve(__dirname, "../services");
const applications = new Map();
const services = Object.create(null);

for (const entry of fs.readdirSync(servicesDirectory, {
  withFileTypes: true,
})) {
  if (!entry.isDirectory()) continue;

  const servicePath = path.join(servicesDirectory, entry.name, "index.js");
  if (!fs.existsSync(servicePath)) continue;

  services[entry.name] = require(servicePath);
}

for (const entry of fs.readdirSync(appsDirectory, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;

  const serverPath = path.join(appsDirectory, entry.name, "server.js");
  if (!fs.existsSync(serverPath)) continue;

  const createRouter = require(serverPath);
  if (typeof createRouter !== "function") {
    throw new Error(`App "${entry.name}" must export a router factory.`);
  }

  const hostname = `${entry.name.toLowerCase()}.${domain}`;
  applications.set(hostname, createRouter(express));
}

const wwwRouter = applications.get(`www.${domain}`);
if (!wwwRouter) {
  throw new Error(
    "The apps/www folder must export the default website router.",
  );
}
applications.set(`api.${domain}`, wwwRouter);

const server = express();
server.locals.services = services;
server.use(express.json({ limit: "2mb" }));
server.use(express.urlencoded({ extended: false }));
server.use(cookieParser());
server.use("/404-assets", express.static(path.join(__dirname, "404")));

server.use((req, res, next) => {
  const hostname = normalizeDomain(req.hostname);
  const app = hostname === domain ? wwwRouter : applications.get(hostname);

  if (!app) return next();
  if (hostname === `api.${domain}`) {
    const origin = req.headers.origin;
    if (typeof origin === "string") {
      try {
        const originUrl = new URL(origin);
        if (
          (originUrl.protocol === "https:" || originUrl.protocol === "http:") &&
          (originUrl.hostname === domain ||
            originUrl.hostname.endsWith(`.${domain}`))
        ) {
          res.header("Access-Control-Allow-Origin", origin);
          res.header("Vary", "Origin");
          res.header("Access-Control-Allow-Credentials", "true");
          res.header(
            "Access-Control-Allow-Headers",
            "Content-Type, Authorization",
          );
          res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
        }
      } catch {}
    }
    if (req.method === "OPTIONS") return res.sendStatus(204);
  }
  return app(req, res, next);
});

server.use(sendNotFoundPage);

module.exports = server;

if (require.main === module) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port.");
  }

  const httpServer = server.listen(port, () => {
    console.log(`Host router listening on port ${port}`);
  });

  httpServer.on("upgrade", (req, socket, head) => {
    const hostname = normalizeDomain(req.headers.host?.split(":")[0] || "");
    if (hostname === `vpn.${domain}` && req.url?.endsWith("/wisp/")) {
      wisp.server.routeRequest(req, socket, head);
    } else {
      socket.destroy();
    }
  });
}
