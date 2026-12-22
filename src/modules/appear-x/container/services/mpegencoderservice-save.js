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

const needsUpdate = async (before, after, collection, label) => {
    if (isDeepStrictEqual(before, after)) return false;
    if (!before?.key || before.key !== after?.key || !before.value || !after.value) {
        throw new Error(`${label} is unavailable; revert changes and try again`);
    }
    const items = await mongoSingle.get(collection);
    const current = items?.find((item) => item.key === after.key);
    if (isDeepStrictEqual(current, after)) return false;
    if (!isDeepStrictEqual(current, before)) {
        throw new Error(`${label} changed since editing began; revert changes and try again`);
    }
    return true;
};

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

const validateVideoProfile = async (before, after) => {
    if (isDeepStrictEqual(constraintFields(before), constraintFields(after))) return;
    if (
        after.resolution?.vertical === "V_2160" &&
        (before.resolution?.vertical !== "V_2160" || after.resolution.fps !== before.resolution?.fps)
    ) {
        throw new Error("UHD hardware support is unknown; use the Appear UI");
    }
    const { validBitrate, validFormat } = await import("../utils/mpeg-video-constraints.mjs");
    if (!validFormat(after) || !validBitrate(after)) {
        throw new Error(
            "Video format or bitrate is not supported for this configuration; adjust it or use the Appear UI"
        );
    }
};

const getOutputChanges = async ({
    original,
    outputs,
    encoderService,
    outputsKnown: expectedMapping,
    inputServiceKeys: expectedInputs,
}) => {
    const updates = [];
    const removals = [];
    const before = new Map(original.outputs.map((output) => [output.key, output]));
    const after = new Map(outputs.map((output) => [output.key, output]));
    const changedKeys = [...new Set([...before.keys(), ...after.keys()])].filter(
        (key) => !isDeepStrictEqual(before.get(key), after.get(key))
    );
    if (!changedKeys.length) return { updates, removals };

    const { inputServiceKeys, outputServiceKeys, outputsKnown } = await inputServiceSourcesGet(encoderService);
    if (!outputsKnown || expectedMapping !== outputsKnown) {
        throw new Error(
            "Output mapping is unavailable or has changed. Revert changes and manage outputs in the Appear UI"
        );
    }
    if (
        !Array.isArray(expectedInputs) ||
        !isDeepStrictEqual([...expectedInputs].sort(), [...inputServiceKeys].sort())
    ) {
        throw new Error("Input services have changed. Revert changes and try again");
    }
    const allOutputs = await mongoSingle.get("mpegIpOutputs");
    if (!Array.isArray(allOutputs)) {
        throw new Error("Output data is unavailable; try again after the device has refreshed");
    }
    const existingOutputs = await ipOutputsFilter(inputServiceKeys, allOutputs);
    for (const key of changedKeys) {
        const previous = before.get(key);
        const pending = after.get(key);
        const current = allOutputs.find((output) => output.key === key);
        if ((previous && !isEditableOutput(previous)) || (current && !isEditableOutput(current))) {
            throw new Error("This output is read-only. Revert changes and manage it in the Appear UI");
        }
        if (current && !existingOutputs.includes(current)) {
            throw new Error("This output no longer belongs to the encoder. Revert changes and try again");
        }
        if (isDeepStrictEqual(current, pending)) continue;
        if (!isDeepStrictEqual(current, previous)) {
            throw new Error("This output changed since editing began. Revert changes and try again");
        }
        if (!pending) {
            removals.push(current);
            continue;
        }
        if (!isEditableOutput(pending)) {
            throw new Error("This output must be managed in the Appear UI");
        }
        const source = pending.value.outputSettings.tsWhitelistMode.dvbMode.source.multiplex[0].service.source;
        if (!current && (outputServiceKeys.length !== 1 || source !== outputServiceKeys[0])) {
            throw new Error("Adding an output requires exactly one matching input service; use the Appear UI");
        }
        if (current && !inputServiceKeys.includes(source)) {
            throw new Error("This output no longer matches an input service. Revert changes and try again");
        }
        updates.push(pending);
    }
    return { updates, removals };
};

module.exports = async (serviceId) => {
    let step = "validate pending changes";
    let deviceWriteInProgress = false;
    const completed = [];
    try {
        const localdata = await localdataGet(serviceId);
        if (!localdata) {
            throw new Error("No pending changes to save");
        }
        const { original, encoderService, videoProfile, testGeneratorProfile, originalTestGeneratorProfile } =
            localdata;
        if (!Array.isArray(localdata.outputs) || !Array.isArray(original?.outputs)) {
            throw new Error("Output data is missing from the pending changes; revert changes and try again");
        }
        if (encoderService?.key !== serviceId || original.encoderService?.key !== serviceId) {
            throw new Error("The pending changes do not match this encoder; revert changes and try again");
        }
        if (
            originalTestGeneratorProfile &&
            (!testGeneratorProfile?.key ||
                testGeneratorProfile.key !== encoderService.value?.testGenerator?.value?.profile?.id)
        ) {
            throw new Error("The edited test profile no longer matches the encoder assignment");
        }
        const updateService = await needsUpdate(
            original.encoderService,
            encoderService,
            "mpegEncoderServices",
            "Encoder service"
        );
        const updateVideo = await needsUpdate(
            original.videoProfile,
            videoProfile,
            "mpegEncodeVideoProfiles",
            "Video profile"
        );
        if (updateVideo) {
            await validateVideoProfile(original.videoProfile.value, videoProfile.value);
        }
        const updateTest =
            originalTestGeneratorProfile &&
            (await needsUpdate(
                originalTestGeneratorProfile,
                testGeneratorProfile,
                "mpegEncodeTestGeneratorProfiles",
                "Test profile"
            ));
        const { updates, removals } = await getOutputChanges(localdata);

        const writeRecord = async (label, record, collection, write) => {
            step = `update ${label} on the device`;
            deviceWriteInProgress = true;
            await write(record);
            completed.push(label);
            deviceWriteInProgress = false;
            step = `update the ${label} cache`;
            if (!(await dbItemUpdate(collection, [record]))) {
                throw new Error("Cache update was not confirmed");
            }
        };
        if (updateService) {
            await writeRecord("encoder service", encoderService, "mpegEncoderServices", mpegEncoderServiceUpdate);
        }
        if (updateVideo) {
            await writeRecord("video profile", videoProfile, "mpegEncodeVideoProfiles", mpegEncodeVideoProfileUpdate);
        }
        if (updateTest) {
            await writeRecord(
                "test generator profile",
                testGeneratorProfile,
                "mpegEncodeTestGeneratorProfiles",
                mpegTestGeneratorProfileProfileUpdate
            );
        }

        if (updates.length || removals.length) {
            step = "update outputs on the device";
            deviceWriteInProgress = true;
            const idsToDelete = await mpegEncoderOutputsUpdate(updates, removals, (operation) =>
                completed.push(operation)
            );
            deviceWriteInProgress = false;
            step = "update the output cache";
            if (updates.length && !(await dbItemUpdate("mpegIpOutputs", updates, true))) {
                throw new Error("Cache update was not confirmed");
            }
            step = "remove deleted outputs from the cache";
            if (idsToDelete.length && !(await dbItemDelete("mpegIpOutputs", idsToDelete))) {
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
