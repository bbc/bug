"use strict";

const mongoSingle = require("@core/mongo-single");
const mpegEncoderServiceUpdate = require("@utils/mpegencoderservice-update");
const logger = require("@core/logger")(module);

module.exports = async (serviceId) => {
    try {
        // fetch existing data
        const mpegEncoderServices = await mongoSingle.get("mpegEncoderServices");
        if (!mpegEncoderServices) {
            return false;
        }
        let mpegEncoderService = mpegEncoderServices.find((e) => e.key === serviceId);
        if (!mpegEncoderService) {
            logger.warning(`service id ${serviceId} not found`);
            return false;
        }

        // change value
        mpegEncoderService.value.enabled = false;

        // save to device/db
        return (
            (await mpegEncoderServiceUpdate(mpegEncoderService)) &&
            (await mongoSingle.set("mpegEncoderServices", mpegEncoderServices, 60))
        );
    } catch (error) {
        logger.error(`Failed to disable encoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
