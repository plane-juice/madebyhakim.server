module.exports = (app) => {
    app.use(require("./photos.routes.js"));
    app.use(require("./albums.routes.js"));
    app.use(require("./groups.routes.js"));
};
