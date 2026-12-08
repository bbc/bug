"use strict";

const mongoSingle = require("@core/mongo-single");
const mpegEncoderServiceUpdate = require("@utils/mpegencoderservice-update");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, videoProfileId) => {
    try {
        // fetch existing data
        const mpegEncoderServices = await mongoSingle.get("mpegEncoderServices");
        if (!mpegEncoderServices) {
            return false;
        }
        const mpegEncoderService = mpegEncoderServices.find((e) => e.key === serviceId);
        if (!mpegEncoderService) {
            logger.warning(`service id ${serviceId} not found`);
            return false;
        }

        // change value
        mpegEncoderService.value.video.profile.id = videoProfileId;

        // save to device/db
        return (
            (await mpegEncoderServiceUpdate(mpegEncoderService)) &&
            (await mongoSingle.set("mpegEncoderServices", mpegEncoderServices, 60))
        );
    } catch (error) {
        logger.error(
            `Failed to set video profile ${videoProfileId} on encoder service ${serviceId}: ${
                error?.stack || error?.message || error
            }`
        );
        throw error;
    }
};
