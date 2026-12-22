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
    let step = "validate pending changes";
    let deviceWriteInProgress = false;
    const completed = [];
    try {
        const { validBitrate, validFormat } = await import("../utils/mpeg-video-constraints.mjs");
        const localdata = await localdataGet(serviceId);
        if (!localdata) {
            throw new Error("No pending changes to save");
        }
        if (!Array.isArray(localdata.outputs)) {
            throw new Error("Output data is missing from the pending changes; revert changes and try again");
        }
        if (
            localdata.testGeneratorProfileEdited &&
            (!localdata.testGeneratorProfile?.key ||
                localdata.testGeneratorProfile.key !== localdata.encoderService?.value?.testGenerator?.value?.profile?.id)
        ) {
            throw new Error("The edited test profile no longer matches the encoder assignment");
        }
        const profiles = await mongoSingle.get("mpegEncodeVideoProfiles");
        const original = profiles?.find((profile) => profile.key === localdata.videoProfile?.key)?.value;
        const pending = localdata.videoProfile?.value;
        if (!original || !pending) {
            throw new Error("Video profile is unavailable; revert changes and try again");
        }
        const constraintFields = (profile) => ({
            codec: profile.codec,
            latency: profile.latency,
            resolution: {
                vertical: profile.resolution?.vertical,
                horizontal: profile.resolution?.horizontal,
                fps: profile.resolution?.fps,
                scan: profile.resolution?.scan,
            },
            level: profile.cparams?.hevc?.level,
            tier: profile.cparams?.hevc?.tier,
            gop: profile.gop?.structure,
            bitrate: profile.bitrate,
        });
        if (!isDeepStrictEqual(constraintFields(original), constraintFields(pending))) {
            if (pending.resolution?.vertical === "V_2160" &&
                (original.resolution?.vertical !== "V_2160" || pending.resolution.fps !== original.resolution?.fps)) {
                throw new Error("UHD hardware support is unknown; use the Appear UI");
            }
            if (!validFormat(pending) || !validBitrate(pending)) {
                throw new Error("Video format or bitrate is not supported for this configuration; adjust it or use the Appear UI");
            }
        }

        const { inputServiceKeys, outputServiceKeys, outputsKnown } = await inputServiceSourcesGet(localdata.encoderService);
        if (localdata.outputsKnown !== outputsKnown || (!outputsKnown && localdata.outputs.length)) {
            throw new Error("Output mapping is unavailable or has changed. Revert changes and manage outputs in the Appear UI");
        }
        if (
            !Array.isArray(localdata.inputServiceKeys) ||
            JSON.stringify([...localdata.inputServiceKeys].sort()) !== JSON.stringify([...inputServiceKeys].sort())
        ) {
            throw new Error("Input services have changed. Revert changes and try again");
        }
        const allOutputs = outputsKnown ? await mongoSingle.get("mpegIpOutputs") : [];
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

        step = "update encoder service on the device";
        deviceWriteInProgress = true;
        await mpegEncoderServiceUpdate(localdata.encoderService);
        completed.push("encoder service");
        deviceWriteInProgress = false;
        step = "update the encoder service cache";
        if (!(await dbItemUpdate("mpegEncoderServices", [localdata.encoderService]))) {
            throw new Error("Cache update was not confirmed");
        }

        step = "update video profile on the device";
        deviceWriteInProgress = true;
        await mpegEncodeVideoProfileUpdate(localdata.videoProfile);
        completed.push("video profile");
        deviceWriteInProgress = false;
        step = "update the video profile cache";
        if (!(await dbItemUpdate("mpegEncodeVideoProfiles", [localdata.videoProfile]))) {
            throw new Error("Cache update was not confirmed");
        }

        if (localdata.testGeneratorProfileEdited) {
            step = "update test generator profile on the device";
            deviceWriteInProgress = true;
            await mpegTestGeneratorProfileProfileUpdate(localdata.testGeneratorProfile);
            completed.push("test generator profile");
            deviceWriteInProgress = false;
            step = "update the test generator profile cache";
            if (!(await dbItemUpdate("mpegEncodeTestGeneratorProfiles", [localdata.testGeneratorProfile]))) {
                throw new Error("Cache update was not confirmed");
            }
        }

        if (outputsKnown) {
            step = "update outputs on the device";
            deviceWriteInProgress = true;
            const idsToDelete = await mpegEncoderOutputsUpdate(editableOutputs, existingOutputs, (operation) =>
                completed.push(operation)
            );
            deviceWriteInProgress = false;
            step = "update the output cache";
            if (!(await dbItemUpdate("mpegIpOutputs", editableOutputs, true))) {
                throw new Error("Cache update was not confirmed");
            }
            step = "remove deleted outputs from the cache";
            if (!(await dbItemDelete("mpegIpOutputs", idsToDelete))) {
                throw new Error("Cache deletion was not confirmed");
            }
        }

        step = "clear pending changes";
        const result = await localdataRevert(serviceId);
        if (!result) {
            throw new Error("Pending changes could not be cleared");
        }
        return result;
    } catch (error) {
        logger.error(`Failed to save encoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        const confirmed = completed.length ? ` Confirmed device updates: ${completed.join(", ")}.` : "";
        const uncertain = deviceWriteInProgress ? " The attempted device update may also have been applied." : "";
        const advice = completed.length || deviceWriteInProgress ? " Check the device state before retrying." : "";
        throw new Error(`Failed to ${step}: ${error.message.replace(/\.+$/, "")}.${confirmed}${uncertain}${advice}`, {
            cause: error,
        });
    }
};
