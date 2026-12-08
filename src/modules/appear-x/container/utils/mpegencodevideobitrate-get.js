"use strict";

const logger = require("@core/logger")(module);

module.exports = (bitrate) => {
    if (Number.isInteger(bitrate?.cbr) && !Object.hasOwn(bitrate, "cvbr")) {
        return { mode: "CBR", value: bitrate.cbr };
    }
    if (Number.isInteger(bitrate?.cvbr?.averageBitrate) && !Object.hasOwn(bitrate, "cbr")) {
        return { mode: "CVBR", value: bitrate.cvbr.averageBitrate };
    }
    logger.error("Unsupported video bitrate variant");
    throw new Error("Unsupported video bitrate variant");
};
