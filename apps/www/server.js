const path = require("path");

module.exports = (express) => {
  const router = express.Router();

  require("./backend/api")(router);
  router.use(express.static(path.join(__dirname, "frontend")));

  return router;
};
