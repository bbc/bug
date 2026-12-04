"use strict";

const { parentPort, workerData } = require("worker_threads");
const delay = require("delay");
const register = require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);
const starlink = require("./../utils/starlink");
const { InfluxDB, Point } = require("@influxdata/influxdb-client");

parentPort.postMessage({
    restartDelay: 10000,
    restartOn: ["address", "port", "telemetry", "telemetryUrl", "telemetryToken", "telemetryOrganization", "telemetryBucket"],
});

const main = async () => {
    try {
        // Connect to the db
        await mongoDb.connect(workerData.id);

        const starlinkClient = new starlink(workerData.address, workerData.port);
        let writeApi;

        console.log(workerData)
        if (workerData.telemetry) {
            logger.debug("Connecting to InfluxDB to send telemetry...");

            const writeApi = new InfluxDB({
                url: workerData.telemetryUrl,
                token: workerData.telemetryToken,
                writeOptions: {
                    batchSize: 50,
                    flushInterval: 5000, // milliseconds
                },
            }).getWriteApi(workerData.telemetryOrganization, workerData.telemetryBucket, "ns");

            writeApi.useDefaultTags({
                panelId: workerData?.id,
                panelName: workerData?.name,
            });
        }

        while (true) {

            if (writeApi) {
                const starlinkStats = new Point("stats").intField("duration", 100)
                writeApi.writePoint(starlinkStats);
            }

            await delay(300000);
        }
    } catch (err) {
        logger.error("fatal error");
        logger.error(err.stack || err.message || err);
        process.exit();
    }
};

main().catch((err) => {
    logger.error("startup failure");
    logger.error(err.stack || err.message || err);
    process.exit(1);
});
