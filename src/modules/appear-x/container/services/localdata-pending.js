"use strict";

const localdataGet = require("@services/localdata-get");
const logger = require("@core/logger")(module);

module.exports = async (serviceId) => {
    try {
        // check localdata first (because we may have unsaved changes)
        return (await localdataGet(serviceId)) ? true : false;
    } catch (error) {
        logger.error(
            `Failed to check pending local data for service ${serviceId}: ${error?.stack || error?.message || error}`
        );
        throw error;
    }
};
