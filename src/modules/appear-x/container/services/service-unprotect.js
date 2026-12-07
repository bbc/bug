const configGet = require("@core/config-get");
const configPutViaCore = require("@core/config-putviacore");
const logger = require("@core/logger")(module);

module.exports = async (serviceId) => {
    try {
        const config = await configGet();
        if (!config) {
            return false;
        }

        if (!config.protectedServices.includes(serviceId)) {
            logger.warning(`cannot find service ${serviceId}`);
            return false;
        }

        logger.info(`unprotecting service ${serviceId}`);

        config.protectedServices = config.protectedServices.filter((item) => item !== serviceId);

        return await configPutViaCore(config);
    } catch (error) {
        logger.error(`Failed to unprotect service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
