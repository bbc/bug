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

        config.protectedInterfaces = config.protectedInterfaces ?? [];

        if (config.protectedInterfaces.includes(interfaceId)) {
            throw new Error(`interface ${interfaceId} already protected`);
        }

        logger.info(`protecting interface ${interfaceId}`);
        config.protectedInterfaces.push(interfaceId);

        const updated = await configPutViaCore(config);
        if (!updated) {
            throw new Error("failed to persist protected interfaces");
        }
        return updated;

    } catch (err) {
        err.message = `interface-protect(${interfaceId}): ${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    }
};
