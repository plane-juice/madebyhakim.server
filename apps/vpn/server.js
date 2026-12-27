const path = require("path");
const { createRequire } = require("module");
const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../router/package.json"),
);

const { scramjetPath } = requireFromRouter("@mercuryworkshop/scramjet/path");
const { baremuxPath } = requireFromRouter("@mercuryworkshop/bare-mux/node");
const { epoxyPath } = requireFromRouter("@mercuryworkshop/epoxy-transport");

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

  return router;
};
