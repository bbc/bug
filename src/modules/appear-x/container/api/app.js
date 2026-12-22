const express = require("express");
const createError = require("http-errors");
const workerStore = require("@core/worker-store");
const logger = require("@core/logger")(module);

// load routes
const configRouter = require("@routes/config");
const defaultRouter = require("@routes/default");
const statusRouter = require("@routes/status");
const serviceRouter = require("@routes/service");
const mpegEncoderServiceRouter = require("@routes/mpegencoderservice");
const mpegDecoderServiceRouter = require("@routes/mpegdecoderservice");
const mpegEncodeProfileRouter = require("@routes/mpegencodeprofile");
const thumbRouter = require("@routes/thumb");
const chassisRouter = require("@routes/chassis");
const localdataRouter = require("@routes/localdata");
const validateRouter = require("@routes/validate");
const codecDbRouter = require("@routes/codecdb");

const heapInfo = require("@core/heap-info");

//Print the heap size
heapInfo(console);

const app = express();

const workers = (req, res, next) => {
    req.workers = workerStore;
    next();
};

app.use(workers);

app.set("json spaces", 2);
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.use("/api/config", configRouter);
app.use("/api/status", statusRouter);
app.use("/api/service", serviceRouter);
app.use("/api/mpegencoderservice", mpegEncoderServiceRouter);
app.use("/api/mpegdecoderservice", mpegDecoderServiceRouter);
app.use("/api/mpegencodeprofile", mpegEncodeProfileRouter);
app.use("/api/thumb", thumbRouter);
app.use("/api/chassis", chassisRouter);
app.use("/api/localdata", localdataRouter);
app.use("/api/validate", validateRouter);
app.use("/api/codecdb", codecDbRouter);

app.use("*", defaultRouter);

app.use((err, _req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    const statusCode = err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    const errorLocation = err.stack ? err.stack.split('\n')[1].trim() : "Unknown location";

    logger.error(`ERROR: ${message} | ${errorLocation}`);

    res.status(statusCode).json({
        status: "error",
        message: message
    });
});

module.exports = app;
