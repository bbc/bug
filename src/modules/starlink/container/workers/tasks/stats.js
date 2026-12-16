"use strict";

const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);
const { Point } = require("@influxdata/influxdb-client");

module.exports = async ({
    interval,
    latitude,
    longitude,
    starlinkClient,
    starlinkStatusCollection,
    starlinkHistoryCollection,
    writeApi,
}) => {
    try {
        logger.debug("Collecting Starlink stats...");

        const now = new Date();
        const starlinkStatus = await starlinkClient.getStatus();
        const starlinkDiagnostics = await starlinkClient.getDiagnostics();
        const starlinkHistory = await starlinkClient.getHistory();
        const starlinkObstructions = await starlinkClient.getObstructions();
        let starlinkLocation;
        try {
            starlinkLocation = await starlinkClient.getLocation();
        } catch (error) {
            logger.debug("Starlink terminal location not available on this hardware model");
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
                    .floatField("longitude", starlinkLocation?.longitude || longitude)
                    .floatField("latitude", starlinkLocation?.latitude || latitude)
                    .intField("popPingLatencyMs", starlinkStatus.popPingLatencyMs)
                    .intField("fractionObstructed", starlinkStatus.fractionObstructed || 0)
                    .intField("timeToFirstNonemptySlot", starlinkStatus.secondsToFirstNonemptySlot)
                    .timestamp(now)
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
                    .timestamp(now)
            );
        }

        if (starlinkLocation) {
            await mongoSingle.set("location", starlinkLocation);
        }

        await mongoSingle.set("diagnostics", starlinkDiagnostics);
        await mongoSingle.set("obstructions", starlinkObstructions);
        await starlinkStatusCollection.insertOne({
            timestamp: now,
            ...starlinkStatus,
        });

        const latestArrayIndex = starlinkHistory.current % 900;
        const startArrayIndex = latestArrayIndex - interval;
        const starlinkHistoryNew = [];

        for (let i = startArrayIndex; i < latestArrayIndex; i++) {
            starlinkHistoryNew.push({
                popPingDropRate: starlinkHistory?.popPingDropRate[i],
                popPingLatencyMs: starlinkHistory?.popPingLatencyMs[i],
                downlinkThroughputBps: starlinkHistory?.downlinkThroughputBps[i],
                uplinkThroughputBps: starlinkHistory?.uplinkThroughputBps[i],
                snr: starlinkHistory?.snr[i],
                scheduled: starlinkHistory?.scheduled[i],
                obstructed: starlinkHistory?.obstructed[i],
                timestamp: new Date(now - (interval - starlinkHistoryNew.length) * 1000),
            });
        }

        for (const starlinkHistoryNewItem of starlinkHistoryNew) {
            await starlinkHistoryCollection.insertOne({
                ...starlinkHistoryNewItem,
            });
        }

        if (writeApi) {
            for (const starlinkHistoryNewItem of starlinkHistoryNew) {
                await writeApi.writePoint(
                    await new Point("starlink-history")
                        .tag("hardwareDishId", starlinkStatus?.hardware?.id || "unknown")
                        .tag("hardwareVersion", starlinkStatus?.deviceInfo?.hardwareVersion || "unknown")
                        .tag("softwareVersion", starlinkStatus?.deviceInfo?.softwareVersion || "unknown")
                        .tag("countryCode", starlinkStatus?.deviceInfo?.countryCode || "unknown")
                        .floatField("popPingDropRate", starlinkHistoryNewItem.popPingDropRate || 0)
                        .floatField("popPingLatencyMs", starlinkHistoryNewItem.popPingLatencyMs || 0)
                        .floatField("downlinkThroughputBps", starlinkHistoryNewItem.downlinkThroughputBps || 0)
                        .floatField("uplinkThroughputBps", starlinkHistoryNewItem.uplinkThroughputBps || 0)
                        .floatField("snr", starlinkHistoryNewItem.snr || 0)
                        .floatField("scheduled", starlinkHistoryNewItem.scheduled || 0)
                        .floatField("obstructed", starlinkHistoryNewItem.obstructed || 0)
                        .timestamp(starlinkHistoryNewItem.timestamp)
                );
            }
        }
    } catch (error) {
        logger.error(error.stack || error.message || error);
        throw error;
    }
};
