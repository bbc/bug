const statusCheckMongoSingle = require("@core/status-checkmongosingle");
const { statusCheckHeartbeat } = require("@core/heartbeat");
const statusCheckAlarms = require("./status-checkalarms");
const statusCheckService = require("./status-checkservices");
const statusCheckConfig = require("@core/status-checkconfig");
const chassisFeatures = require("@services/chassis-features");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        const features = await chassisFeatures();
        const encoderHeartbeat = features.includes("encoder")
            ? (await statusCheckHeartbeat({
                collectionName: "mpegEncoderHeartbeat",
                timeout: 60,
                errorMessage: "No recent successful MPEG encoder data update.",
            })).map((item) => ({ ...item, key: "mpegEncoderHeartbeat" }))
            : [];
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
            encoderHeartbeat,
            await statusCheckAlarms(),
            await statusCheckService(),
            await statusCheckConfig()
        );
    } catch (error) {
        logger.error(`Failed to get module status: ${error?.stack || error?.message || error}`);
        return [];
    }
};
