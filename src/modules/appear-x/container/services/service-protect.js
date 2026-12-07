const configGet = require("@core/config-get");
const configPutViaCore = require("@core/config-putviacore");
const logger = require("@core/logger")(module);

module.exports = async (serviceId) => {
    try {
        const config = await configGet();
        if (!config) {
            return false;
        }
        if (!config.protectedServices) {
            config.protectedServices = [];
        }
        if (config.protectedServices.includes(serviceId)) {
            logger.warning(`service ${serviceId} already protected`);
            return false;
        }
        logger.info(`protecting service ${serviceId}`);
        config.protectedServices.push(serviceId);
        return await configPutViaCore(config);
    } catch (error) {
        logger.error(`Failed to protect service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
