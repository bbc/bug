const formats = [
    { vertical: "V_1080", horizontal: "H_1920", fps: ["FPS_25", "FPS_29_97", "FPS_30", "FPS_50", "FPS_59_94", "FPS_60"] },
    { vertical: "V_720", horizontal: "H_1280", fps: ["FPS_29_97", "FPS_50", "FPS_59_94", "FPS_60"] },
    { vertical: "V_576", horizontal: "H_720", fps: ["FPS_25"] },
    { vertical: "V_480", horizontal: "H_720", fps: ["FPS_29_97"] },
    { vertical: "V_2160", horizontal: "H_3840", fps: ["FPS_25", "FPS_29_97", "FPS_30", "FPS_50", "FPS_59_94", "FPS_60"] },
];

function codecProfile(codec, chroma, depth) {
    if (codec === "AVC") {
        return chroma === "CS_420" ? (depth === 8 ? "HIGH" : "HIGH10") : "HIGH42210";
    }
    return chroma === "CS_420" ? (depth === 8 ? "MAIN" : "MAIN10") : "MAIN42210";
}

function setCodec(profile, codec, setLatency) {
    profile.codec = codec;
    const name = codecProfile(codec, profile.resolution.chromaSampling, profile.bitDepth);
    profile.cparams = codec === "AVC"
        ? { avc: { profile: name, level: "AUTO", codingMode: "AUTO", idrFrequency: 4, cabac: false } }
        : { hevc: { profile: name, level: "AUTO", tier: "High", idrFrequency: 0 } };
    setLatency(profile, profile.latency);
}

function fixScanGop(profile) {
    if (profile.codec === "HEVC" && profile.gop?.structure === "IPB") {
        const count = profile.resolution.scan === "INTERLACED" ? 4 : 8;
        if (profile.gop.maxBframes !== count) {
            profile.gop.maxBframes = count;
            profile.gop.size = count * 8;
            profile.gop.ldb = false;
        }
    }
}

function definitions() {
    const cases = [];
    for (const latency of ["NORMAL", "LOW", "ULL"]) {
        cases.push({ name: `latency ${latency}`, change: (profile, constraints) => constraints.setLatency(profile, latency) });
    }
    for (const boundary of ["min", "max"]) {
        cases.push({
            name: `bitrate ${boundary === "min" ? "minimum" : "maximum"}`,
            available: (profile) => Number.isInteger(profile.bitrate?.cbr) || "CVBR is read-only",
            change: (profile, constraints) => {
                profile.bitrate.cbr = constraints.bitrateRange(profile)[boundary] * 1000000;
            },
        });
    }
    for (const codec of ["AVC", "HEVC"]) {
        const selectCodec = (profile, constraints) => {
            if (codec === "AVC" && profile.resolution.vertical === "V_2160") {
                Object.assign(profile.resolution, { vertical: "V_1080", horizontal: "H_1920", scan: "PROGRESSIVE" });
                fixScanGop(profile);
            }
            setCodec(profile, codec, constraints.setLatency);
        };
        cases.push({ name: `codec ${codec}`, change: selectCodec });
        for (const chroma of ["CS_420", "CS_422"]) {
            for (const depth of [8, 10]) {
                const profiles = codec === "AVC" && chroma === "CS_420" && depth === 8
                    ? ["MAIN", "HIGH"]
                    : [codecProfile(codec, chroma, depth)];
                for (const name of profiles) {
                    cases.push({
                        name: `${codec} profile ${name}, color ${chroma}, ${depth} bit`,
                        change: (profile, constraints) => {
                            selectCodec(profile, constraints);
                            profile.resolution.chromaSampling = chroma;
                            profile.bitDepth = depth;
                            profile.cparams[codec.toLowerCase()].profile = name;
                        },
                    });
                }
            }
        }
    }
    for (const format of formats) {
        for (const fps of format.fps) {
            const scans = [];
            if (["V_1080", "V_576", "V_480"].includes(format.vertical) && ["FPS_25", "FPS_29_97"].includes(fps)) {
                scans.push("INTERLACED");
            }
            if (["V_720", "V_1080", "V_2160"].includes(format.vertical)) scans.push("PROGRESSIVE");
            for (const scan of scans) {
                cases.push({
                    name: `format ${format.vertical} ${fps} ${scan}`,
                    available: (profile) => (
                        format.vertical !== "V_2160" ||
                        (profile.resolution.vertical === "V_2160" && fps === profile.resolution.fps)
                    ) || "UHD changes are unavailable in BUG",
                    change: (profile) => {
                        Object.assign(profile.resolution, { vertical: format.vertical, horizontal: format.horizontal, fps, scan });
                        fixScanGop(profile);
                    },
                });
            }
        }
    }
    return cases;
}

function buildCases(original, constraints) {
    const baseline = original.value;
    return definitions().map((entry) => {
        if (!constraints.bitrateRange(baseline)) {
            return { name: entry.name, reason: "configuration unsupported by BUG controls" };
        }
        const available = entry.available?.(baseline);
        if (typeof available === "string") return { name: entry.name, reason: available };
        const candidate = structuredClone(original);
        entry.change(candidate.value, constraints);
        const range = constraints.bitrateRange(candidate.value);
        if (!range || !constraints.validFormat(candidate.value)) {
            return { name: entry.name, reason: "unsupported format" };
        }
        if (!constraints.validBitrate(candidate.value) && Number.isInteger(candidate.value.bitrate?.cbr)) {
            candidate.value.bitrate.cbr = range.min * 1000000;
        }
        if (!constraints.validBitrate(candidate.value)) {
            return { name: entry.name, reason: "bitrate cannot be adjusted in BUG" };
        }
        return { name: entry.name, candidate };
    });
}

module.exports = { definitions, buildCases };
