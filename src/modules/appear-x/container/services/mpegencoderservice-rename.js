const mongoSingle = require("@core/mongo-single");
const mpegEncoderServiceUpdate = require("@utils/mpegencoderservice-update");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, serviceLabel) => {
    try {
        if (typeof serviceLabel !== "string") {
            throw new Error("serviceLabel must be a string");
        }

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
        mpegEncoderService.value.label = serviceLabel;

        // save to device/db
        return (
            (await mpegEncoderServiceUpdate(mpegEncoderService)) &&
            (await mongoSingle.set("mpegEncoderServices", mpegEncoderServices, 60))
        );
    } catch (error) {
        logger.error(`Failed to rename encoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
