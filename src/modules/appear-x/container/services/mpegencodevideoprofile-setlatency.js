"use strict";

const mongoSingle = require("@core/mongo-single");
const mpegEncodeVideoProfileUpdate = require("@utils/mpegencodevideoprofile-update");
const logger = require("@core/logger")(module);

module.exports = async (videoProfileId, latency) => {
    try {
        const { setLatency, validBitrate } = await import("../utils/mpeg-video-constraints.mjs");
        // fetch existing data
        const mpegEncodeVideoProfiles = await mongoSingle.get("mpegEncodeVideoProfiles");

        if (!mpegEncodeVideoProfiles) {
            return false;
        }
        const mpegEncodeVideoProfile = mpegEncodeVideoProfiles.find((e) => e.key === videoProfileId);
        if (!mpegEncodeVideoProfile) {
            logger.warning(`profile id ${videoProfileId} not found`);
            return false;
        }

        const updatedProfile = structuredClone(mpegEncodeVideoProfile);
        setLatency(updatedProfile.value, latency);
        if (!validBitrate(updatedProfile.value)) {
            throw new Error("Current bitrate is not valid for the selected latency; adjust it first or use the Appear UI");
        }

        logger.info(`setting latency to ${latency} for profile id ${videoProfileId}`);

        // save to device/db
        return (
            (await mpegEncodeVideoProfileUpdate(updatedProfile)) &&
            (await mongoSingle.set("mpegEncodeVideoProfiles",
                mpegEncodeVideoProfiles.map((profile) => profile.key === videoProfileId ? updatedProfile : profile), 60))
        );
    } catch (error) {
        logger.error(
            `Failed to set latency for video profile ${videoProfileId}: ${error?.stack || error?.message || error}`
        );
        throw error;
    }
};
