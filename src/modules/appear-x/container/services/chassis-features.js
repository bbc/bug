const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        // fetch info
        const chassisInfo = await mongoSingle.get("chassisInfo");

        let features = [];

        if (chassisInfo) {
            for (const eachCard of chassisInfo.cards) {
                features = features.concat(eachCard.value.features);
            }

            features = [...new Set(features)];
        }
        return features;
    } catch (error) {
        logger.error(`Failed to get chassis features: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
