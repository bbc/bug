"use strict";

const mongoSingle = require("@core/mongo-single");
const mpegEncodeVideoProfileUpdate = require("@utils/mpegencodevideoprofile-update");
const getVideoBitrate = require("@utils/mpegencodevideobitrate-get");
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

        if (getVideoBitrate(mpegEncodeVideoProfile.value.bitrate).mode !== "CBR") {
            throw new Error("Only CBR bitrate can be changed in BUG; use the Appear UI for CVBR");
        }
        const newBitrate = Number(bitrate);
        if (!Number.isInteger(newBitrate) || newBitrate <= 0) {
            throw new Error("Bitrate must be a positive integer");
        }
        mpegEncodeVideoProfile.value.bitrate.cbr = newBitrate;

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
