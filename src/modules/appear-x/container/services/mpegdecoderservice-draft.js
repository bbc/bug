"use strict";

const store = require("@services/mpegdecoderservice-draft-store");
const input = require("@services/mpegdecoderservice-input-draft");
const audio = require("@services/mpegdecoderservice-audio-draft");
const output = require("@services/mpegdecoderservice-output-draft");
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

const stageOutput = (serviceId, change) => store.withLock(serviceId, async () => {
    await output.stage(serviceId, change.field, change.value);
    return store.get(serviceId);
});

const save = (serviceId) => store.withLock(serviceId, async () => {
    const draft = await store.get(serviceId);
    if (!draft) throw new Error("No pending decoder changes");
    let inputResult;
    let audioSaved = false;
    let saving = "input";
    try {
        if (draft.input) inputResult = await input.save(serviceId);
        saving = "audio";
        if (draft.audio) audioSaved = await audio.save(serviceId);
        saving = "output";
        if (draft.output) await output.save(serviceId);
    } catch (error) {
        logger.error(`Failed to save decoder changes for ${serviceId}: ${error?.stack || error?.message || error}`);
        if (inputResult || audioSaved) {
            const applied = [inputResult && "input", audioSaved && "audio"].filter(Boolean).join(" and ");
            const retained = inputResult?.removal === "retained" ? " (the old IP input was retained because it is still in use)" : "";
            throw new Error(`Decoder ${applied} changes were saved, but ${saving} failed: ${error.message}${retained}`);
        }
        throw error;
    }
    return { input: inputResult, audio: audioSaved, output: !!draft.output };
});

const cancel = (serviceId) => store.withLock(serviceId, () => store.cancel(serviceId));

module.exports = { get: store.get, stageInput, stageAudio, stageOutput, save, cancel };
