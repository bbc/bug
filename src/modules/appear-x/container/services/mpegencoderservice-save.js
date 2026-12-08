"use strict";

const { isDeepStrictEqual } = require("node:util");
const mongoSingle = require("@core/mongo-single");
const localdataGet = require("@services/localdata-get");
const localdataRevert = require("@services/localdata-revert");
const inputServiceSourcesGet = require("@services/inputservicesources-get");
const ipOutputsFilter = require("@services/ipoutputs-filter");
const mpegEncoderServiceUpdate = require("@utils/mpegencoderservice-update");
const mpegEncoderOutputsUpdate = require("@utils/mpegencoderoutputs-update");
const mpegEncodeVideoProfileUpdate = require("@utils/mpegencodevideoprofile-update");
const mpegTestGeneratorProfileProfileUpdate = require("@utils/mpegencodertestgeneratorprofile-update");
const dbItemUpdate = require("@utils/dbitem-update");
const dbItemDelete = require("@utils/dbitem-delete");
const isEditableOutput = require("@utils/mpegencoderoutput-editable");
const logger = require("@core/logger")(module);

module.exports = async (serviceId) => {
    try {
        const localdata = await localdataGet(serviceId);
        if (!localdata) {
            logger.warning("no localdata to save");
            return false;
        }
        if (!Array.isArray(localdata.outputs)) {
            throw new Error("Output data is missing from the pending changes; revert changes and try again");
        }

        const { inputServiceKeys, outputServiceKeys } = await inputServiceSourcesGet(localdata.encoderService);
        if (
            !Array.isArray(localdata.inputServiceKeys) ||
            JSON.stringify([...localdata.inputServiceKeys].sort()) !== JSON.stringify([...inputServiceKeys].sort())
        ) {
            throw new Error("Input services have changed. Revert changes and try again");
        }
        const allOutputs = await mongoSingle.get("mpegIpOutputs");
        if (!Array.isArray(allOutputs)) {
            throw new Error("Output data is unavailable; try again after the device has refreshed");
        }
        const existingOutputs = await ipOutputsFilter(inputServiceKeys, allOutputs);
        for (const existing of existingOutputs.filter((output) => !isEditableOutput(output))) {
            const pending = localdata.outputs.find((output) => output.key === existing.key);
            if (!pending || !isDeepStrictEqual(pending, existing)) {
                throw new Error("This output changed or is read-only. Revert changes and manage it in the Appear UI");
            }
        }
        const editableOutputs = [];
        for (const output of localdata.outputs) {
            const existing = allOutputs.find((item) => item.key === output.key);
            if (existing && !existingOutputs.includes(existing)) {
                throw new Error("This output no longer belongs to the encoder. Revert changes and try again");
            }
            if (existing && !isEditableOutput(existing)) {
                continue;
            }
            if (!isEditableOutput(output)) {
                throw new Error("This output must be managed in the Appear UI");
            }
            const source = output.value.outputSettings.tsWhitelistMode.dvbMode.source.multiplex[0].service.source;
            if (!existing) {
                if (
                    outputServiceKeys.length !== 1 ||
                    source !== outputServiceKeys[0]
                ) {
                    throw new Error("Adding an output requires exactly one matching input service; use the Appear UI");
                }
            } else if (!inputServiceKeys.includes(source)) {
                throw new Error("This output no longer matches an input service. Revert changes and try again");
            }
            editableOutputs.push(output);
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
        const idsToDelete = await mpegEncoderOutputsUpdate(editableOutputs, existingOutputs);
        if (
            idsToDelete === false ||
            !(await dbItemUpdate("mpegIpOutputs", editableOutputs, true)) ||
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
