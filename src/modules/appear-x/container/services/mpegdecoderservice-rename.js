"use strict";

const updateDecoderService = require("@utils/mpegdecoderservice-update");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, serviceLabel) => {
    try {
        if (typeof serviceLabel !== "string") {
            throw new Error("serviceLabel must be a string");
        }
        if (!serviceLabel.trim()) {
            throw new Error("serviceLabel cannot be blank");
        }
        const result = await updateDecoderService(serviceId, (value) => ({ ...value, label: serviceLabel }));
        logger.info(`Renamed decoder service ${serviceId}`);
        return result;
    } catch (error) {
        logger.error(`Failed to rename decoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
