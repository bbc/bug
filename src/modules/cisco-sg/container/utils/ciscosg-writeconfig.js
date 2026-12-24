"use strict";

const createError = require("http-errors");
const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async () => {
    const config = await configGet();
    if (!config) {
        throw new Error("failed to load config");
    }
    if ((await mongoSingle.get("system"))?.sg200) {
        logger.warning("change blocked: SG200 switches are read-only");
        throw createError(403, "This switch is in read-only mode");
    }
    return config;
};
