"use strict";

const mongoSingle = require("@core/mongo-single");
const mpegEncodeVideoProfileUpdate = require("@utils/mpegencodevideoprofile-update");
const logger = require("@core/logger")(module);

module.exports = async (videoProfileId, bitDepth, chromaSampling) => {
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
        mpegEncodeVideoProfile.value.bitDepth = parseInt(bitDepth);
        mpegEncodeVideoProfile.value.resolution.chromaSampling = chromaSampling;
        if (mpegEncodeVideoProfile.value.codec === "AVC") {
            // update some other parameters to match
            if (chromaSampling === "CS_420") {
                mpegEncodeVideoProfile.value.cparams.avc.profile = parseInt(bitDepth) === 8 ? "HIGH" : "HIGH10";
            } else {
                // 4:2:2
                mpegEncodeVideoProfile.value.cparams.avc.profile = "HIGH42210";
            }
        } else if (mpegEncodeVideoProfile.value.codec === "HEVC") {
            mpegEncodeVideoProfile.value.cparams.hevc.profile = chromaSampling === "CS_420"
                ? (parseInt(bitDepth, 10) === 8 ? "MAIN" : "MAIN10")
                : "MAIN42210";
        }

        logger.info(
            `setting bitDepth to ${bitDepth}, chromaSampling to ${chromaSampling} for profile id ${videoProfileId}`
        );

        // save to device/db
        return (
            (await mpegEncodeVideoProfileUpdate(mpegEncodeVideoProfile)) &&
            (await mongoSingle.set("mpegEncodeVideoProfiles", mpegEncodeVideoProfiles, 60))
        );
    } catch (error) {
        logger.error(
            `Failed to set color for video profile ${videoProfileId}: ${error?.stack || error?.message || error}`
        );
        throw error;
    }
};
