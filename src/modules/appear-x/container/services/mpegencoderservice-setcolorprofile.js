"use strict";

const mongoSingle = require("@core/mongo-single");
const mpegEncoderServiceUpdate = require("@utils/mpegencoderservice-update");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, profileId) => {
    try {
        if (typeof profileId !== "string" || !profileId.trim()) {
            throw new Error("profileId must be a non-empty string");
        }
        const services = await mongoSingle.get("mpegEncoderServices");
        const profiles = await mongoSingle.get("mpegEncodeColorProfiles");
        const index = services?.findIndex((service) => service.key === serviceId) ?? -1;
        if (index < 0 || !services[index].value?.color?.value?.profile || !profiles?.some((profile) => profile.key === profileId)) {
            throw new Error("Encoder service or color profile is unavailable");
        }

        const updated = structuredClone(services[index]);
        updated.value.color.value.profile.id = profileId;
        if (!(await mpegEncoderServiceUpdate(updated))) {
            throw new Error("Device did not confirm the encoder service update");
        }
        const lastUpdated = new Date();
        await mongoSingle.set("mpegEncoderServicesLastUpdated", lastUpdated, 60);
        services[index] = updated;
        return await mongoSingle.set("mpegEncoderServices", services, 60);
    } catch (error) {
        logger.error(`Failed to set color profile for encoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
