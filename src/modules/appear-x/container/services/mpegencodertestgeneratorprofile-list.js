const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        const profiles = await mongoSingle.get("mpegEncodeTestGeneratorProfiles");
        if (!Array.isArray(profiles)) throw new Error("Encoder test profiles are unavailable");
        return profiles;
    } catch (error) {
        logger.error(`Failed to list encoder test profiles: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
