"use strict";

const mongoSingle = require("@core/mongo-single");
const updateDecoderService = require("@utils/mpegdecoderservice-update");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, profileId) => {
    try {
        if (typeof profileId !== "string" || (profileId !== "" && !profileId.trim())) {
            throw new Error("profileId must be a string or empty");
        }
        const profiles = profileId ? await mongoSingle.get("mpegDecodeColorProfiles") : [];
        if (profileId && (!Array.isArray(profiles) || !profiles.some((profile) => profile.key === profileId))) {
            throw new Error("Decoder color profile is unavailable");
        }
        const result = await updateDecoderService(serviceId, (value) => {
            const color = value.color;
            if (color !== undefined && (!color || typeof color !== "object" || Array.isArray(color))) {
                throw new Error("Decoder color configuration is invalid");
            }
            if (color && Object.hasOwn(color, "value")) {
                const profile = color.value?.profile;
                if (!profile || typeof profile !== "object" || Array.isArray(profile) ||
                    typeof profile.id !== "string" || !profile.id.trim()) {
                    throw new Error("Decoder color configuration is invalid");
                }
                if (profileId && profile.cpy && Object.keys(profile.cpy).length > 0) {
                    throw new Error("Decoder color profile has a custom copy; use the Appear UI");
                }
            }
            return {
                ...value,
                color: profileId ? {
                    ...color,
                    value: {
                        ...color?.value,
                        profile: { ...color?.value?.profile, id: profileId, cpy: {} },
                    },
                } : {},
            };
        });
        logger.info(`Updated color profile for decoder service ${serviceId}`);
        return result;
    } catch (error) {
        logger.error(`Failed to set color profile for decoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
