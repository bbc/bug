"use strict";

const configGet = require("@core/config-get");
const logger = require("@core/logger")(module);
const starlink = require("@utils/starlink");

module.exports = async () => {
    try {
        const config = await configGet();
        const starlinkClient = new starlink(config.address, config.port);
        await starlinkClient.reboot();
        logger.info(`rebooting dish ${config.address}:${config.port}`);
        return true;
    } catch (err) {
        logger.error(`Failed to reboot Starlink dish: ${err.stack || err.message || err}`);
        throw err;
    }
};
