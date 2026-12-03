const configGet = require("@core/config-get");
const configPutViaCore = require("@core/config-putviacore");
const logger = require("@core/logger")(module);
const mongoCollection = require("@core/mongo-collection");

module.exports = async (interfaceId) => {
    try {
        if (typeof interfaceId !== "string" || !interfaceId) {
            throw new Error("interfaceId must be a non-empty string");
        }

        const config = await configGet();
        if (!config) {
            throw new Error("failed to load config");
        }

        const interfacesCollection = await mongoCollection("interfaces");
        const iface = await interfacesCollection.findOne({ id: interfaceId });
        if (!iface) {
            logger.info(`cannot find interface ${interfaceId}`);
            return false;
        }

        const interfaceName = iface.name;
        if (!config.protectedInterfaces.includes(interfaceName)) {
            logger.info(`cannot find interface ${interfaceName}`);
            return false;
        }

        config.protectedInterfaces = config.protectedInterfaces.filter((item) => item !== interfaceName);

        return await configPutViaCore(config);
    } catch (err) {
        err.message = `${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    }
};
