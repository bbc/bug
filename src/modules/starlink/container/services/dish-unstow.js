"use strict";

const configGet = require("@core/config-get");
const logger = require("@core/logger")(module);
const starlink = require("@utils/starlink");

module.exports = async (id) => {
    try {
        const config = await configGet();
        const starlinkClient = new starlink(config.address, config.port);
        await starlinkClient.unstow();
        logger.info(`unstowing dish ${config.address}:${config.port}`);
        return true;
    } catch (err) {
        err.message = `dish-unstow(${id}): ${err.stack || err.message || err}`;
        throw err;
    }
};
