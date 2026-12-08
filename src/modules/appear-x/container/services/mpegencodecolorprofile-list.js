"use strict";

const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (sortField = null, sortDirection = "asc", filters = {}) => {
    try {
        const mpegEncodeColorProfiles = await mongoSingle.get("mpegEncodeColorProfiles");

        return (
            mpegEncodeColorProfiles &&
            mpegEncodeColorProfiles
                .map((profile) => {
                    return {
                        id: profile.key,
                        ...profile.value,
                    };
                })
                .sort((a, b) => a?.label.localeCompare(b?.label, "en", { sensitivity: "base" }))
        );
    } catch (error) {
        logger.error(`Failed to list color profiles: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
