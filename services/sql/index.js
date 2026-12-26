const { createRequire } = require("module");
const path = require("path");

const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../router/package.json"),
);

const mysql = requireFromRouter("mysql2/promise");

module.exports = mysql.createPool({
  host: process.env.SQL_HOST || "localhost",
  port: Number(process.env.SQL_PORT) || 3306,
  user: process.env.SQL_USER,
  password: process.env.SQL_PASSWORD,
  database: process.env.SQL_DATABASE || "main",
  waitForConnections: true,
  connectionLimit: 10,
  maxIdle: 10,
  idleTimeout: 60000,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  timezone: "Z",
  allowPublicKeyRetrieval: true,
});
