"use strict";

const StatusItem = require("@core/StatusItem");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        if ((await mongoSingle.get("system"))?.sg200) {
            return [
                new StatusItem({
                    key: "sg200ReadOnly",
                    message: ["SG200 detected - read-only mode"],
                    type: "warning",
                }),
            ];
        }
        return [];
    } catch (err) {
        logger.error(`${err.stack || err.message}`);
        return [];
    }
};
