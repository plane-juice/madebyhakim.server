const { startVideoProcessingWorker } = require("./video-processing.js");

module.exports = (app) => {
    app.use(require("./photos.routes.js"));
    app.use(require("./albums.routes.js"));
    app.use(require("./groups.routes.js"));
    if (process.env.NODE_ENV !== "test") {
        startVideoProcessingWorker();
    }
};
