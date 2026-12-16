"use strict";

const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (serviceId) => {
    try {
        const [services, videoProfiles, colorProfiles, testProfiles] = await Promise.all([
            mongoSingle.get("mpegDecoderServices"),
            mongoSingle.get("mpegDecodeVideoProfiles"),
            mongoSingle.get("mpegDecodeColorProfiles"),
            mongoSingle.get("mpegDecodeTestGeneratorProfiles"),
        ]);
        if (!Array.isArray(services)) throw new Error("Decoder service data is unavailable");
        const service = services.find((entry) => entry?.key === serviceId && entry.value?.coderType === "DECODER");
        if (!service) throw new Error("Decoder service not found");

        const { label, enabled, slot, video, color, testGenerator, signalLoss, lock, additionalLatency } =
            service.value;
        return {
            label,
            enabled,
            slot,
            video,
            color,
            testGenerator,
            signalLoss,
            lock,
            additionalLatency,
            videoProfiles,
            colorProfiles,
            testProfiles,
        };
    } catch (error) {
        logger.error(`Failed to get decoder output for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
