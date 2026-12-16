"use strict";

const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (serviceId) => {
    try {
        const services = await mongoSingle.get("mpegDecoderServices");
        if (!Array.isArray(services)) throw new Error("Decoder service data is unavailable");

        const service = services.find((entry) => entry?.key === serviceId && entry.value?.coderType === "DECODER");
        if (!service) throw new Error("Decoder service not found");
        if (!Array.isArray(service.value.audios)) throw new Error("Decoder audio data is unavailable");

        return {
            commonAudioOptions: service.value.commonAudioOptions,
            audios: service.value.audios,
        };
    } catch (error) {
        logger.error(`Failed to get decoder audio for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
