"use strict";

const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        const profiles = await mongoSingle.get("mpegDecodeColorProfiles");
        if (!Array.isArray(profiles)) throw new Error("Decoder color profiles are unavailable");
        return profiles.map((profile) => ({ id: profile.key, ...profile.value }))
            .sort((a, b) => (a.label || "").localeCompare(b.label || "", "en", { sensitivity: "base" }));
    } catch (error) {
        logger.error(`Failed to list decoder color profiles: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
