const mongoSingle = require("@core/mongo-single");
const StatusItem = require("@core/StatusItem");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        const mpegEncoderServices = await mongoSingle.get("mpegEncoderServices");
        if (mpegEncoderServices == null) {
            return [];
        }

        const totalCount = mpegEncoderServices.length;
        const enabledCount = mpegEncoderServices.filter((es) => es.value.enabled).length;

        if (enabledCount > 0) {
            return new StatusItem({
                message: `${enabledCount} service(s) enabled`,
                key: "servicesactive",
                type: "success",
                flags: [],
            });
        } else if (totalCount > 0) {
            return new StatusItem({
                message: `${totalCount} service(s) defined and idle`,
                key: "servicestotal",
                type: "default",
                flags: [],
            });
        }
        return [];
    } catch (error) {
        logger.error(`Failed to check encoder services: ${error?.stack || error?.message || error}`);
        return [];
    }
};
