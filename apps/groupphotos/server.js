const path = require("path");

module.exports = (express) => {
  const router = express.Router();

  router.use(
    "/shared",
    express.static(path.resolve(__dirname, "../shared/frontend")),
  );
  require("./backend")(router);
  router.use(express.static(path.join(__dirname, "frontend")));

  return router;
};
