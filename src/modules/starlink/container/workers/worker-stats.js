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
    let writeApi;
    try {
        await mongoDb.connect(workerData.id);

        const starlinkStatusCollection = await mongoCollection("status");
        const starlinkHistoryCollection = await mongoCollection("history");

        await starlinkStatusCollection.deleteMany({});
        await starlinkHistoryCollection.deleteMany({});
        await mongoSingle.clear("location");
        await mongoSingle.clear("diagnostics");
        await mongoSingle.clear("obstructions");

        const starlinkClient = new starlink(workerData.address, workerData.port);

        if (workerData.telemetry) {
            writeApi = new InfluxDB({
                url: workerData.telemetryUrl,
                token: workerData.telemetryToken,
                writeOptions: {
                    flushInterval: parseInt(workerData.interval) * 1000 || 5000,
                    maxRetries: 5,
                },
            }).getWriteApi(workerData.telemetryOrganization, workerData.telemetryBucket, "ms");

            writeApi.useDefaultTags({
                panelId: workerData?.id,
                panelName: workerData?.title || ""
            });

            logger.info("Connected to InfluxDB to send telemetry");
        }

        while (true) {
            logger.info("Collecting Starlink stats...");

            const starlinkStatus = await starlinkClient.getStatus();
            const starlinkDiagnostics = await starlinkClient.getDiagnostics();
            const starlinkHistory = await starlinkClient.getHistory();
            const starlinkObstructions = await starlinkClient.getObstructions();
            let starlinkLocation = undefined;
            try {
                starlinkLocation = await starlinkClient.getLocation();
            } catch (error) {
                logger.info("Starlink terminal location not available on this hardware model");
                logger.debug(error);
            }

            starlinkStatus.downlinkThroughputMps = starlinkStatus.downlinkThroughputBps / 1e6;
            starlinkStatus.uplinkThroughputMps = starlinkStatus.uplinkThroughputBps / 1e6;
            delete starlinkStatus.downlinkThroughputBps;
            delete starlinkStatus.uplinkThroughputBps;

            if (writeApi) {
                await writeApi.writePoint(
                    await new Point("starlink-status")
                        .tag("hardwareDishId", starlinkStatus?.hardware?.id || "unknown")
                        .tag("hardwareVersion", starlinkStatus?.deviceInfo?.hardwareVersion || "unknown")
                        .tag("softwareVersion", starlinkStatus?.deviceInfo?.softwareVersion || "unknown")
                        .tag("countryCode", starlinkStatus?.deviceInfo?.countryCode || "unknown")
                        .intField("uptime", starlinkStatus.deviceState.uptimeS)
                        .intField("snr", starlinkStatus.snr || 0)
                        .floatField("downlinkThroughputMps", starlinkStatus.downlinkThroughputMps)
                        .floatField("uplinkThroughputMps", starlinkStatus.uplinkThroughputMps)
                        .intField("popPingLatencyMs", starlinkStatus.popPingLatencyMs)
                        .intField("fractionObstructed", starlinkStatus.fractionObstructed || 0)
                        .intField("timeToFirstNonemptySlot", starlinkStatus.secondsToFirstNonemptySlot)
                );

                await writeApi.writePoint(
                    await new Point("starlink-diagnostics")
                        .tag("hardwareDishId", starlinkStatus?.id || "unknown")
                        .tag("hardwareVersion", starlinkStatus?.hardwareVersion || "unknown")
                        .tag("softwareVersion", starlinkStatus?.hardwareVersion || "unknown")
                        .tag("countryCode", starlinkStatus?.deviceInfo?.countryCode || "unknown")
                        .intField("utcOffsetS", starlinkDiagnostics?.utcOffsetS || 0)
                        .booleanField("stowed", starlinkDiagnostics?.stowed)
                        .floatField(
                            "alignment.boresightAzimuthDeg",
                            starlinkDiagnostics?.alignmentStats?.boresightAzimuthDeg
                        )
                        .floatField(
                            "alignment.boresightElevationDeg",
                            starlinkDiagnostics?.alignmentStats?.boresightElevationDeg
                        )
                        .floatField(
                            "alignment.desiredBoresightAzimuthDeg",
                            starlinkDiagnostics?.alignmentStats?.desiredBoresightAzimuthDeg
                        )
                        .floatField(
                            "alignment.desiredBoresightElevationDeg",
                            starlinkDiagnostics?.alignmentStats?.desiredBoresightElevationDeg
                        )
                        .booleanField("alerts.dishIsHeating", starlinkDiagnostics?.alerts?.dishIsHeating)
                        .booleanField("alerts.dishThermalThrottle", starlinkDiagnostics?.alerts?.dishThermalThrottle)
                        .booleanField("alerts.dishThermalShutdown", starlinkDiagnostics?.alerts?.dishThermalShutdown)
                        .booleanField(
                            "alerts.powerSupplyThermalThrottle",
                            starlinkDiagnostics?.alerts?.powerSupplyThermalThrottle
                        )
                        .booleanField("alerts.motorsStuck", starlinkDiagnostics?.alerts?.motorsStuck)
                        .booleanField("alerts.mastNotNearVertical", starlinkDiagnostics?.alerts?.mastNotNearVertical)
                        .booleanField("alerts.slowEthernetSpeeds", starlinkDiagnostics?.alerts?.slowEthernetSpeeds)
                        .booleanField(
                            "alerts.softwareInstallPending",
                            starlinkDiagnostics?.alerts?.softwareInstallPending
                        )
                        .booleanField(
                            "alerts.movingTooFastForPolicy",
                            starlinkDiagnostics?.alerts?.movingTooFastForPolicy
                        )
                        .booleanField("alerts.obstructed", starlinkDiagnostics?.alerts?.obstructed)
                );
            }

            if (starlinkLocation) {
                await mongoSingle.set("location", starlinkLocation);
            }

            await mongoSingle.set("diagnostics", starlinkDiagnostics);

            await mongoSingle.set("obstructions", starlinkObstructions);

            await starlinkStatusCollection.insertOne({
                timestamp: new Date(),
                ...starlinkStatus,
            });

            await starlinkHistoryCollection.insertOne({
                timestamp: new Date(),
                ...starlinkHistory,
            });

            await delay(parseInt(workerData.interval) * 1000);
        }
    } catch (err) {
        if (writeApi) {
            await writeApi.flush();
            await writeApi.close();
        }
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
