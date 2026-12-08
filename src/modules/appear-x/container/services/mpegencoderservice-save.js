"use strict";

const localdataGet = require("@services/localdata-get");
const localdataRevert = require("@services/localdata-revert");
const mpegEncoderServiceUpdate = require("@utils/mpegencoderservice-update");
const mpegEncoderOutputsUpdate = require("@utils/mpegencoderoutputs-update");
const mpegEncodeVideoProfileUpdate = require("@utils/mpegencodevideoprofile-update");
const mpegTestGeneratorProfileProfileUpdate = require("@utils/mpegencodertestgeneratorprofile-update");
const dbItemUpdate = require("@utils/dbitem-update");
const dbItemDelete = require("@utils/dbitem-delete");
const logger = require("@core/logger")(module);

module.exports = async (serviceId) => {
    try {
        const localdata = await localdataGet(serviceId);
        if (!localdata) {
            logger.warning("no localdata to save");
            return false;
        }

        // update encoderService first
        if (
            !(await mpegEncoderServiceUpdate(localdata.encoderService)) ||
            !(await dbItemUpdate("mpegEncoderServices", [localdata.encoderService]))
        ) {
            logger.warning("failed to update mpeg service");
            return false;
        }

        // update video profile
        if (
            !(await mpegEncodeVideoProfileUpdate(localdata.videoProfile)) ||
            !(await dbItemUpdate("mpegEncodeVideoProfiles", [localdata.videoProfile]))
        ) {
            logger.warning("failed to update video profile");
            return false;
        }

        // update test
        if (
            localdata.testGeneratorProfile != null &&
            (!(await mpegTestGeneratorProfileProfileUpdate(localdata.testGeneratorProfile)) ||
                !(await dbItemUpdate("mpegEncodeTestGeneratorProfiles", [localdata.testGeneratorProfile])))
        ) {
            logger.warning("failed to update test generator profile");
            return false;
        }

        // update outputs
        const idsToDelete = await mpegEncoderOutputsUpdate(localdata.encoderService, localdata.outputs);
        if (
            idsToDelete === false ||
            !(await dbItemUpdate("mpegIpOutputs", localdata.outputs, true)) ||
            !(await dbItemDelete("mpegIpOutputs", idsToDelete))
        ) {
            logger.warning("failed to update mpeg outputs");
            return false;
        }

        return await localdataRevert(serviceId);
    } catch (error) {
        logger.error(`Failed to save encoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
