"use strict";

const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);

module.exports = async (serviceId) => {
    try {
        const localdataCollection = await mongoCollection("localdata");
        const localdata = await localdataCollection.findOne({ key: serviceId });
        if (localdata) {
            return localdata?.localdata;
        }
        return null;
    } catch (error) {
        logger.error(`Failed to get local data for service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
