"use strict";

const mongoSingle = require("@core/mongo-single");
const mpegEncodeVideoProfileUpdate = require("@utils/mpegencodevideoprofile-update");
const logger = require("@core/logger")(module);

module.exports = async (videoProfileId, bitrate) => {
    try {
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

        // change values
        mpegEncodeVideoProfile.value.bitrate = parseInt(bitrate);

        logger.info(`setting bitrate to ${bitrate} for profile id ${videoProfileId}`);

        // save to device/db
        return (
            (await mpegEncodeVideoProfileUpdate(mpegEncodeVideoProfile)) &&
            (await mongoSingle.set("mpegEncodeVideoProfiles", mpegEncodeVideoProfiles, 60))
        );
    } catch (error) {
        logger.error(
            `Failed to set bitrate for video profile ${videoProfileId}: ${error?.stack || error?.message || error}`
        );
        throw error;
    }
};
