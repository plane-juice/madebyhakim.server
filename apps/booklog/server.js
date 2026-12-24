const path = require("path");

module.exports = (express) => {
  const router = express.Router();

  require("./index")(router);
  router.use(express.static(path.join(__dirname, "frontend")));

  return router;
};
