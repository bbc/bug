"use strict";

const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        const config = await configGet();
        if (!config) return [];

        const alarms = await mongoSingle.get("alarms");
        const ignored = config.ignoredAlarms || [];
        return (alarms || []).filter((alarm) =>
            !ignored.some((text) =>
                alarm.name.toLowerCase().includes(text.toLowerCase()) ||
                alarm.message.toLowerCase().includes(text.toLowerCase())
            )
        );
    } catch (error) {
        logger.error(`Failed to list alarms: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
