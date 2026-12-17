"use strict";

const getFrameRate = (value) => {
    const match = typeof value === "string" && /^FPS_(\d+)(?:_(\d+))?$/.exec(value);
    if (!match) return null;

    const fps = match[2] === "1001"
        ? Number((Number(match[1]) * 1000 / 1001).toFixed(2))
        : Number(`${match[1]}${match[2] ? `.${match[2]}` : ""}`);
    return fps > 0 ? String(fps) : null;
};

const formatElementaryStream = (video) => {
    const fps = getFrameRate(video?.framerate?.value);
    if (video?.valid !== true || !fps ||
        !Number.isInteger(video.hSize) || video.hSize <= 0 ||
        !Number.isInteger(video.vSize) || video.vSize <= 0 ||
        !["INTERLACED", "PROGRESSIVE"].includes(video.scan?.value)) {
        return null;
    }

    const scan = video.scan.value === "INTERLACED" ? "i" : "p";
    return [String(video.hSize), "x", String(video.vSize), `${scan}${fps}`];
};

const formatRawVideo = (video) => {
    const fps = getFrameRate(video?.framerate?.value);
    const mode = video?.videoMode?.value;
    const match = typeof mode === "string" && /^V_(480|576|720|1080|2160)(i|p)$/.exec(mode);
    if (video?.valid !== true || !fps || !match) return null;

    return [`${match[1]}${match[2]}${fps}`];
};

module.exports = (status) => {
    const input = status?.video?.value?.input?.input;
    const output = status?.video?.value?.output?.output;

    const inputParts = input?.raw ? formatRawVideo(input.raw) : formatElementaryStream(input?.ts?.es);
    const outputParts = output?.raw ? formatRawVideo(output.raw) : formatElementaryStream(output?.es);

    return {
        input: inputParts?.join("") ?? null,
        output: outputParts?.join("") ?? null,
        inputParts,
        outputParts,
    };
};
