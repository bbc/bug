"use strict";

const mongoSingle = require("@core/mongo-single");
const StatusItem = require("@core/StatusItem");
const alarmsList = require("./alarms-list");
const logger = require("@core/logger")(module);

module.exports = async (options) => {
    try {
        const [alarms, ...collections] = await Promise.all([
            alarmsList(),
            ...["mpegEncoderServices", "mpegDecoderServices", "mpegIpInputs", "mpegIpOutputs",
                "mpegInputServices", "mpegDecoderInputServices"].map((name) => mongoSingle.get(name)),
        ]);
        const serviceIds = new Set(collections.flatMap((collection) =>
            Array.isArray(collection) ? collection.flatMap((entry) => [
                entry?.key,
                ...(Array.isArray(entry?.value?.sources) ? entry.value.sources.map((source) => source?.key) : []),
            ]) : []
        ).filter((id) => typeof id === "string" && id));

        const items = [];

        const typeMaps = {
            EVENT: "info",
            NOTICE: "info",
            WARNING: "warning",
            CRITICAL: "warning",
            MAJOR: "warning",
        };

        if (alarms && alarms.length > 0) {
            for (const eachAlarm of alarms) {
                if (!serviceIds.has(eachAlarm.objectId)) {
                    items.push(
                        new StatusItem({
                            title: eachAlarm.name,
                            key: eachAlarm.objectId,
                            message: eachAlarm.message,
                            type: typeMaps[eachAlarm.severity],
                            flags: [],
                        })
                    );
                }
            }
        }
        return items;
    } catch (error) {
        logger.error(`Failed to check alarms: ${error?.stack || error?.message || error}`);
        return [];
    }
};
