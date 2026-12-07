"use strict";

const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (inputServiceKeys) => {
    try {
        const mpegIpOutputs = await mongoSingle.get("mpegIpOutputs");

        // find any IP outputs which have been created from this DVB service
        return mpegIpOutputs.filter((ipo) => {
            return inputServiceKeys.includes(
                ipo.value.outputSettings.tsWhitelistMode.dvbMode.source.multiplex[0].service.source
            );
        });
    } catch (error) {
        logger.error(`Failed to filter IP outputs: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
