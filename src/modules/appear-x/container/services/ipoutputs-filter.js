"use strict";

const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (inputServiceKeys, outputs) => {
    try {
        const mpegIpOutputs = outputs ?? (await mongoSingle.get("mpegIpOutputs"));

        // find any IP outputs which have been created from this DVB service
        return mpegIpOutputs.filter((ipo) => {
            const multiplex = ipo.value?.outputSettings?.tsWhitelistMode?.dvbMode?.source?.multiplex;
            return (
                Array.isArray(multiplex) && multiplex.some((entry) => inputServiceKeys.includes(entry?.service?.source))
            );
        });
    } catch (error) {
        logger.error(`Failed to filter IP outputs: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
