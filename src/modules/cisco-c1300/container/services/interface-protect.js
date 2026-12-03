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

        // check if the interface is already protected
        if (config.protectedInterfaces.includes(interfaceId)) {
            logger.info(`interface ${interfaceId} already protected`);
            return; // intentionally do nothing if already protected
        }

        logger.info(`protecting interface ${interfaceId}`);

        // add the interface to the protected list
        config.protectedInterfaces.push(interfaceId);

        // persist the updated config
        const updated = await configPutViaCore(config);
        if (!updated) {
            throw new Error("failed to persist protected interfaces");
        }
        return updated;
    } catch (err) {
        err.message = `failed to protect interface ${interfaceId}: ${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    }
};
