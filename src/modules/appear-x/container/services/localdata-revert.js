"use strict";

const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);

module.exports = async (serviceId) => {
    try {
        const localdataCollection = await mongoCollection("localdata");
        return await localdataCollection.deleteOne({ key: serviceId });
    } catch (error) {
        logger.error(`Failed to revert local data for service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
