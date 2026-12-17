"use strict";

const { parentPort, workerData } = require("worker_threads");
require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const mongoCollection = require("@core/mongo-collection");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);
const starlink = require("./../utils/starlink");
const { InfluxDB } = require("@influxdata/influxdb-client");
const workerTaskManager = require("@core/worker-taskmanager");

parentPort.postMessage({
    restartDelay: 20000,
    restartOn: [
        "address",
        "port",
        "interval",
        "telemetry",
        "telemetryUrl",
        "telemetryToken",
        "telemetryOrganization",
        "telemetryBucket",
    ],
});

const main = async () => {
    await mongoDb.connect(workerData.id);

    const starlinkStatusCollection = await mongoCollection("status");
    const starlinkHistoryCollection = await mongoCollection("history");

    await starlinkStatusCollection.deleteMany({});
    await starlinkHistoryCollection.deleteMany({});
    await mongoSingle.clear("location");
    await mongoSingle.clear("diagnostics");
    await mongoSingle.clear("obstructions");

    const interval = parseInt(workerData.interval, 10);
    const latitude = parseFloat(workerData?.latitude || 0);
    const longitude = parseFloat(workerData?.longitude || 0);

    const starlinkClient = new starlink(workerData.address, workerData.port);
    let writeApi;

    if (workerData.telemetry) {
        writeApi = new InfluxDB({
            url: workerData.telemetryUrl,
            token: workerData.telemetryToken,
            writeOptions: {
                flushInterval: interval * 1000 || 5000,
                maxRetries: 5,
            },
        }).getWriteApi(workerData.telemetryOrganization, workerData.telemetryBucket, "ms");

        writeApi.useDefaultTags({
            panelId: workerData?.id,
            panelName: workerData?.title || "",
        });

        logger.info("Connected to InfluxDB to send telemetry");
    }

    workerTaskManager({
        tasks: [{ name: "stats", seconds: interval }],
        context: {
            interval,
            latitude,
            longitude,
            starlinkClient,
            starlinkStatusCollection,
            starlinkHistoryCollection,
            writeApi,
        },
        baseDir: __dirname,
    });
};

main().catch((err) => {
    logger.error("startup failure");
    logger.error(err.stack || err.message || err);
    process.exit(1);
});
