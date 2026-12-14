"use strict";

const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);
const trafficRange = require("@services/traffic-range");

module.exports = async (start = null, end = null, sortField = null, sortDirection = "asc", filters = {}) => {
    try {
        const devicesCollection = await mongoCollection("devices");
        const devices = await devicesCollection.find(filters).toArray();

        const traffic = await trafficRange(start, end);
        const devicesWithTraffic = devices.map((item) => {
            const result = traffic.find((trafficItem) => trafficItem?.ip === item.address) || {};
            return { ...item, ...result };
        });

        return devicesWithTraffic.sort((a, b) => {
            return sortDirection === "asc" ? b[sortField] - a[sortField] : a[sortField] - b[sortField];
        });
    } catch (err) {
        err.message = `${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    }
};
