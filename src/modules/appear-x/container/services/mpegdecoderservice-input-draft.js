"use strict";

const configGet = require("@core/config-get");
const { randomUUID } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const mongoCollection = require("@core/mongo-collection");
const localdataGet = require("@services/localdata-get");
const localdataSet = require("@services/localdata-set");
const inputGet = require("@services/mpegdecoderservice-input-get");
const setSource = require("@services/mpegdecoderservice-input-setsource");
const createInput = require("@services/mpegdecoderservice-input-create");
const updateInput = require("@services/mpegdecoderservice-input-update");
const removeInput = require("@services/mpegdecoderservice-input-remove");
const { validateNewInput } = require("@utils/mpegdecoder-new-input");
const logger = require("@core/logger")(module);
const saving = new Set();

const get = async (serviceId) => {
    const draft = await localdataGet(serviceId);
    if (draft && draft.kind !== "decoder-input") throw new Error("Pending data is not a decoder input draft");
    return draft;
};

const requireUnprotected = async (serviceId) => {
    const config = await configGet();
    if (!config) throw new Error("Device configuration is unavailable");
    if (config.protectedServices != null && !Array.isArray(config.protectedServices)) {
        throw new Error("Service protection data is invalid");
    }
    if (config.protectedServices?.includes(serviceId)) throw new Error("Decoder service is protected");
};

const set = async (serviceId, sourceId) => {
    try {
        if (sourceId !== null && (typeof sourceId !== "string" || !sourceId.trim())) {
            throw new Error("Invalid input source");
        }
        await requireUnprotected(serviceId);
        const [current, existing] = await Promise.all([inputGet(serviceId), get(serviceId)]);
        if (!["empty", "internal", "external"].includes(current.state)) {
            throw new Error("This input cannot be changed here");
        }
        const expectedSourceId = existing ? existing.expectedSourceId : current.sourceId ?? null;
        const expectedInputId = existing ? existing.expectedInputId ?? null : current.inputId ?? null;
        if (expectedSourceId !== null && (typeof expectedSourceId !== "string" || !expectedSourceId.trim())) {
            throw new Error("Current decoder source is unavailable");
        }
        const internal = current.internalSources.filter((source) => source.id === sourceId);
        const external = current.externalSources.filter((source) => source.sourceId === sourceId && source.selectable);
        if (sourceId !== null && internal.length + external.length !== 1) {
            throw new Error("Selected input source is unavailable or ambiguous");
        }
        if (sourceId === null && expectedSourceId === null) {
            if (!existing) throw new Error("No input to remove");
            const collection = await mongoCollection("localdata");
            const result = await collection.deleteOne({ key: serviceId, localdata: existing });
            if (result.deletedCount !== 1) throw new Error("Pending input changed; refresh and try again");
            return null;
        }

        const draft = {
            kind: "decoder-input",
            expectedSourceId,
            expectedInputId,
            sourceId,
            sourceName: internal[0]?.label ?? external[0]?.sourceName ?? null,
        };
        if (external.length === 1) draft.inputId = external[0].id;
        if (!(await localdataSet(serviceId, draft))) throw new Error("Failed to save pending decoder input");
        return draft;
    } catch (error) {
        logger.error(`Failed to stage decoder input for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};

const setNew = async (serviceId, newInput) => {
    try {
        await requireUnprotected(serviceId);
        const [current, existing] = await Promise.all([inputGet(serviceId), get(serviceId)]);
        if (!["empty", "internal", "external"].includes(current.state)) {
            throw new Error("This input cannot be changed here");
        }
        const expectedSourceId = existing ? existing.expectedSourceId : current.sourceId ?? null;
        const expectedInputId = existing ? existing.expectedInputId ?? null : current.inputId ?? null;
        if (expectedSourceId !== null && (typeof expectedSourceId !== "string" || !expectedSourceId.trim())) {
            throw new Error("Current decoder source is unavailable");
        }
        const draft = {
            kind: "decoder-input",
            expectedSourceId,
            expectedInputId,
            sourceId: null,
            newInputId: randomUUID(),
            newInput: validateNewInput(newInput, current.interfaces),
        };
        if (!(await localdataSet(serviceId, draft))) throw new Error("Failed to save pending decoder input");
        return draft;
    } catch (error) {
        logger.error(`Failed to stage new IP input for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};

const setUpdate = async (serviceId, inputSettings) => {
    try {
        await requireUnprotected(serviceId);
        const [current, existing] = await Promise.all([inputGet(serviceId), get(serviceId)]);
        if (current.state !== "external" || !current.inputId || !current.sourceId) {
            throw new Error("Only the current external IP input can be edited");
        }
        if (existing && !existing.updateInput) {
            throw new Error("Cancel pending input selection changes before editing its settings");
        }
        if (existing && (existing.expectedSourceId !== current.sourceId || existing.expectedInputId !== current.inputId)) {
            throw new Error("Decoder input changed; refresh and try again");
        }
        const expectedSourceId = existing ? existing.expectedSourceId : current.sourceId;
        const expectedInputId = existing ? existing.expectedInputId : current.inputId;
        const draft = {
            kind: "decoder-input",
            expectedSourceId,
            expectedInputId,
            sourceId: current.sourceId,
            updateInput: validateNewInput(
                inputSettings,
                current.interfaces.filter((item) => item.slot === current.slot)
            ),
        };
        if (!(await localdataSet(serviceId, draft))) throw new Error("Failed to save pending IP input settings");
        return draft;
    } catch (error) {
        logger.error(`Failed to stage IP input settings for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};

const save = async (serviceId) => {
    if (saving.has(serviceId)) throw new Error("Decoder input is already being saved");
    saving.add(serviceId);
    try {
        await requireUnprotected(serviceId);
        const draft = await get(serviceId);
        if (!draft) throw new Error("No pending decoder input changes");
        if (draft.updateInput) {
            await updateInput(serviceId, draft);
            const collection = await mongoCollection("localdata");
            const result = await collection.deleteOne({ key: serviceId, localdata: draft });
            if (result.deletedCount !== 1) {
                throw new Error("IP input was updated, but pending changes were not cleared");
            }
            return { updated: true };
        }
        if (!draft.newInput && (typeof draft.sourceId !== "string" || !draft.sourceId.trim())) {
            throw new Error("Select a replacement input before saving");
        }
        let sourceId = draft.sourceId;
        let inputId = draft.inputId ?? null;
        if (draft.newInput) {
            try {
                ({ sourceId, inputId } = await createInput(serviceId, draft));
                if (!isDeepStrictEqual(await get(serviceId), draft)) {
                    throw new Error("Pending changes were modified during creation");
                }
            } catch (error) {
                if (error.code === "IP_INPUT_CONFLICT") throw error;
                throw new Error(
                    `New IP input ${draft.newInput.label} (${draft.newInputId}) may exist on the device. ` +
                    `Check the Appear UI before retrying: ${error.message}`
                );
            }
        }
        try {
            await setSource(serviceId, sourceId, draft.expectedSourceId, inputId, draft.expectedInputId ?? null);
        } catch (error) {
            const created = draft.newInput ? `New IP input ${draft.newInput.label} (${draft.newInputId}) exists. ` : "";
            throw new Error(`${created}The decoder update may not have completed. Check the device before retrying: ${error.message}`);
        }
        if (!isDeepStrictEqual(await get(serviceId), draft)) {
            throw new Error("The decoder source was updated, but pending changes were modified. Check the device before retrying");
        }
        let removal = null;
        if (draft.expectedInputId && draft.expectedInputId !== inputId) {
            try {
                removal = await removeInput(serviceId, draft.expectedInputId);
            } catch (error) {
                throw new Error(
                    `The decoder source was updated, but the old IP input could not be removed or verified. ` +
                    `Check the device and cancel the pending draft before retrying: ${error.message}`
                );
            }
        }
        const collection = await mongoCollection("localdata");
        const result = await collection.deleteOne({ key: serviceId, localdata: draft });
        if (result.deletedCount !== 1) {
            throw new Error("Decoder source was updated, but pending changes were not cleared; refresh before retrying");
        }
        return { removal };
    } catch (error) {
        logger.error(`Failed to save decoder input for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    } finally {
        saving.delete(serviceId);
    }
};

module.exports = { get, set, setNew, setUpdate, save };
