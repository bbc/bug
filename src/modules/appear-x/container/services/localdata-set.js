"use strict";

const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, newLocalData) => {
    try {
        // fetch hashed address of device to use as id
        // const deviceId = await deviceIdGet();

        // fetch the existing data
        const localdataCollection = await mongoCollection("localdata");

        // save and return
        return await localdataCollection.replaceOne(
            { key: serviceId },
            { key: serviceId, localdata: newLocalData },
            { upsert: true }
        );
    } catch (error) {
        logger.error(`Failed to set local data for service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
