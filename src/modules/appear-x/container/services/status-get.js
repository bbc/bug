"use strict";

const statusCheckMongoSingle = require("@core/status-checkmongosingle");
const statusCheckAlarms = require("./status-checkalarms");
const statusCheckService = require("./status-checkservices");
const statusCheckConfig = require("@core/status-checkconfig");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        return [].concat(
            await statusCheckMongoSingle({
                collectionName: "chassisInfo",
                message: ["There is no recent chassis data for this device.", "Check your settings."],
                itemType: "critical",
                timeoutSeconds: 60,
                flags: ["restartPanel", "configurePanel"],
            }),
            await statusCheckAlarms(),
            await statusCheckService(),
            await statusCheckConfig()
        );
    } catch (error) {
        logger.error(`Failed to get module status: ${error?.stack || error?.message || error}`);
        return [];
    }
};
