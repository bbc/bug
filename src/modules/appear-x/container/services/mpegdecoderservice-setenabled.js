"use strict";

const updateDecoderService = require("@utils/mpegdecoderservice-update");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, enabled) => {
    try {
        const result = await updateDecoderService(serviceId, (value) => {
            if (typeof value.enabled !== "boolean") {
                throw new Error(`Decoder service ${serviceId} has an invalid enabled state`);
            }
            return { ...value, enabled };
        });
        logger.info(`${enabled ? "Enabled" : "Disabled"} decoder service ${serviceId}`);
        return result;
    } catch (error) {
        logger.error(`Failed to ${enabled ? "enable" : "disable"} decoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
