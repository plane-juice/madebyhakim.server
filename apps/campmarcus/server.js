const path = require("path");

module.exports = (express) => {
  const router = express.Router();

  router.use("/shared", express.static(path.resolve(__dirname, "../shared/frontend")));
  router.get("/semaphore", (_req, res) => {
    res.redirect(302, "/semaphore/frontend/");
  });
  router.use(express.static(path.join(__dirname, "frontend")));

  return router;
};
