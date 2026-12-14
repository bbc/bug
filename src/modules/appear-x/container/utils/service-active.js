"use strict";

const getAudioStatus = require("./audio-status");
const logger = require("@core/logger")(module);

module.exports = (audios, serviceStatus, coderType) => {
    if (!serviceStatus) {
        logger.debug("Service status is unavailable");
        return false;
    }

    const audio = getAudioStatus(audios, serviceStatus);
    if (!audio) return false;

    const input = serviceStatus.video?.value?.input?.input;
    const output = serviceStatus.video?.value?.output?.output;
    let videoValid = false;
    let inputLocked = true;

    if (coderType === "ENCODER") {
        if (output?.es) {
            videoValid = output.es.valid === true;
        } else if (input?.raw && output?.raw) {
            videoValid = input.raw.valid === true && output.raw.valid === true;
        }

        const sdi = serviceStatus.sdi?.[0]?.value;
        if (sdi) {
            inputLocked = sdi.videoLockInput === true &&
                (sdi.quad?.value == null || sdi.quad.value.lock === true);
        }
    } else if (coderType === "DECODER" && input?.ts && output?.raw) {
        videoValid = output.raw.valid === true;
    }

    const outOfAlignment = serviceStatus.lock?.value?.videoAlignmentStatus?.value?.outOfAlignment;
    return videoValid && inputLocked &&
        (audio.configured === 0 || audio.running === audio.configured) &&
        outOfAlignment !== true;
};
