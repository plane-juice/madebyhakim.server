const { createRequire } = require("module");
const path = require("path");

const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../router/package.json"),
);

const mysql = requireFromRouter("mysql2/promise");

function createPool(database) {
  return mysql.createPool({
    host: process.env.SQL_HOST || "localhost",
    port: Number(process.env.SQL_PORT) || 3306,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database,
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
}

const pools = {
  main: createPool(
    process.env.SQL_DATABASE_MAIN || process.env.SQL_DATABASE || "main",
  ),
  booklog: createPool(process.env.SQL_DATABASE_BOOKLOG || "booklog"),
  groupphotos: createPool(
    process.env.SQL_DATABASE_GROUPPHOTOS || "groupphotos",
  ),
};

module.exports = pools.main;
module.exports.main = pools.main;
module.exports.booklog = pools.booklog;
module.exports.groupphotos = pools.groupphotos;
