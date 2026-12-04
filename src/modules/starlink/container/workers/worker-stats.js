"use strict";

const { parentPort, workerData } = require("worker_threads");
const delay = require("delay");
const register = require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const mongoCollection = require("@core/mongo-collection");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);
const starlink = require("./../utils/starlink");
const { InfluxDB, Point } = require("@influxdata/influxdb-client");

parentPort.postMessage({
    restartDelay: 10000,
    restartOn: [
        "address",
        "port",
        "telemetry",
        "telemetryUrl",
        "telemetryToken",
        "telemetryOrganization",
        "telemetryBucket",
    ],
});

const main = async () => {
    try {
        await mongoDb.connect(workerData.id);

        const starlinkStats = await mongoCollection("stats");
        const starlinkHistory = await mongoCollection("history");

        await starlinkStats.deleteMany({});
        await starlinkHistory.deleteMany({});
        await mongoSingle.clear("location");
        await mongoSingle.clear("status");

        const starlinkClient = new starlink(workerData.address, workerData.port);
        await starlinkClient.connect();

        let writeApi;
        if (workerData.telemetry) {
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

            logger.info("Connected to InfluxDB to send telemetry");
        }

        while (true) {
            logger.info("Collecting Starlink stats...");

            const starlinkStatus = await starlinkClient.getStatus();
            const starlinkStats = await starlinkClient.getStats();
            const starlinkHistory = await starlinkClient.getHistory();
            const starlinkLocation = await starlinkClient.getLocation();

            console.log(starlinkStatus);

            if (writeApi) {
                writeApi.writePoint(new Point("stats").intField("duration", 100));
            }

            await mongoSingle.set("location", starlinkLocation);
            await mongoSingle.set("status", starlinkStatus);

            await starlinkStats.insertOne({
                timestamp: new Date(),
                ...starlinkStats,
            });

            await starlinkHistory.insertOne({
                timestamp: new Date(),
                ...starlinkHistory,
            });

            await delay(parseInt(workerData.interval) * 1000);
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
