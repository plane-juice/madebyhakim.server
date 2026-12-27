const path = require("path");
const { createRequire } = require("module");
const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../../../router/package.json"),
);

const { createServer } = requireFromRouter("node:http");
const scramjetPath = path.join(
  path.dirname(
    requireFromRouter.resolve("@mercuryworkshop/scramjet/package.json"),
  ),
  "dist",
);
const { baremuxPath } = requireFromRouter("@mercuryworkshop/bare-mux/node");
const { epoxyPath } = requireFromRouter("@mercuryworkshop/epoxy-transport");
const wisp = requireFromRouter("@mercuryworkshop/wisp-js/server");
module.exports = (express) => {
  const router = express.Router();

  router.use(
    "/shared",
    express.static(path.resolve(__dirname, "../shared/frontend")),
  );
  router.use(express.static(path.join(__dirname, "public")));
  router.use("/scram/", express.static(scramjetPath));
  router.use("/baremux/", express.static(baremuxPath));
  router.use("/epoxy/", express.static(epoxyPath));

  const server = createServer(router);
  server.on("upgrade", (req, socket, head) => {
    if (req.url.endsWith("/wisp/")) {
      wisp.server.routeRequest(req, socket, head);
    } else {
      socket.end();
    }
  });
  return router;
};
