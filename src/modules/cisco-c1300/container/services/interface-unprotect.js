"use strict";

const configGet = require("@core/config-get");
const configPutViaCore = require("@core/config-putviacore");
const logger = require("@core/logger")(module);

module.exports = async (interfaceId) => {
    try {
        if (!interfaceId) {
            throw new Error("interfaceId is required");
        }

        const config = await configGet();
        if (!config) {
            throw new Error("failed to load config");
        }

        // check if the interface is actually protected
        if (!config.protectedInterfaces.includes(interfaceId)) {
            logger.info(`cannot find interface ${interfaceId}`);
            return false;
        }

        logger.info(`unprotecting interface ${interfaceId}`);

        // remove the interface from the protected list
        config.protectedInterfaces = config.protectedInterfaces.filter(
            (item) => item !== interfaceId
        );

        // persist the updated config
        const updated = await configPutViaCore(config);
        if (!updated) {
            throw new Error("failed to persist protected interfaces");
        }
        return updated;
    } catch (err) {
        err.message = `failed to unprotect interface ${interfaceId}: ${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    }
};
