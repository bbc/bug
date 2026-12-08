const statusCheckMongoSingle = require("@core/status-checkmongosingle");
const { statusCheckHeartbeat } = require("@core/heartbeat");
const statusCheckAlarms = require("./status-checkalarms");
const statusCheckService = require("./status-checkservices");
const statusCheckConfig = require("@core/status-checkconfig");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        return [].concat(
            await statusCheckHeartbeat({
                timeout: 15,
                errorMessage: "No recent successful connection to the Appear X chassis.",
            }),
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
