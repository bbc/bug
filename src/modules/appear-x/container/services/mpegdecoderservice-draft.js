"use strict";

const store = require("@services/mpegdecoderservice-draft-store");
const input = require("@services/mpegdecoderservice-input-draft");
const audio = require("@services/mpegdecoderservice-audio-draft");
const logger = require("@core/logger")(module);

const stageInput = (serviceId, selection) => store.withLock(serviceId, async () => {
    if (Object.hasOwn(selection, "newInput")) await input.setNew(serviceId, selection.newInput);
    else if (Object.hasOwn(selection, "updateInput")) await input.setUpdate(serviceId, selection.updateInput);
    else await input.set(serviceId, selection.sourceId);
    return store.get(serviceId);
});

const stageAudio = (serviceId, change) => store.withLock(serviceId, async () => {
    await audio.stage(serviceId, change.action, change.uid, change.field, change.value);
    return store.get(serviceId);
});

const save = (serviceId) => store.withLock(serviceId, async () => {
    const draft = await store.get(serviceId);
    if (!draft) throw new Error("No pending decoder changes");
    let inputResult;
    try {
        if (draft.input) inputResult = await input.save(serviceId);
        if (draft.audio) await audio.save(serviceId);
    } catch (error) {
        logger.error(`Failed to save decoder changes for ${serviceId}: ${error?.stack || error?.message || error}`);
        if (inputResult) {
            const retained = inputResult.removal === "retained" ? " (the old IP input was retained because it is still in use)" : "";
            throw new Error(`Decoder input was saved, but audio failed: ${error.message}${retained}`);
        }
        throw error;
    }
    return { input: inputResult, audio: !!draft.audio };
});

const cancel = (serviceId) => store.withLock(serviceId, () => store.cancel(serviceId));

module.exports = { get: store.get, stageInput, stageAudio, save, cancel };
