"use strict";

const mongoSingle = require("@core/mongo-single");
const mpegEncoderServiceUpdate = require("@utils/mpegencoderservice-update");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, profileId) => {
    try {
        if (typeof profileId !== "string" || (profileId !== "" && !profileId.trim())) {
            throw new Error("profileId must be a string or empty");
        }
        const services = await mongoSingle.get("mpegEncoderServices");
        const profiles = await mongoSingle.get("mpegEncodeColorProfiles");
        const index = services?.findIndex((service) => service.key === serviceId) ?? -1;
        const color = services?.[index]?.value?.color;
        if (
            index < 0 ||
            !color || typeof color !== "object" || Array.isArray(color) ||
            (Object.hasOwn(color, "value") && !color.value?.profile) ||
            (profileId && (!Array.isArray(profiles) || !profiles.some((profile) => profile.key === profileId)))
        ) {
            throw new Error("Encoder service or color profile is unavailable");
        }

        const updated = structuredClone(services[index]);
        updated.value.color = profileId
            ? {
                ...color,
                value: {
                    ...color.value,
                    profile: { cpy: {}, ...color.value?.profile, id: profileId },
                },
            }
            : {};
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
