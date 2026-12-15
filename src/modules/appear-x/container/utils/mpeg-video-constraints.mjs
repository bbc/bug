const ranges = {
    AVC: {
        NORMAL: {
            PROGRESSIVE: { V_1080: [1, 64], V_720: [1, 50] },
            INTERLACED: { V_1080: [1, 64], V_576: [1, 16], V_480: [1, 16] },
        },
        LOW: {
            I_ONLY: { V_1080: [50, 160], V_720: [32, 150], V_576: [16, 50], V_480: [16, 50] },
            PROGRESSIVE: { V_1080: [3, 64], V_720: [2, 50] },
            INTERLACED: { V_1080: [2, 64], V_576: [1, 16], V_480: [1, 16] },
        },
        ULL: {
            PROGRESSIVE: { V_1080: [3, 64], V_720: [2, 32] },
            INTERLACED: { V_1080: [2, 64], V_576: [1, 16], V_480: [1, 16] },
        },
    },
    HEVC: {
        NORMAL: {
            Main: {
                PROGRESSIVE: { V_2160: [4, 120], V_1080: [1, 60], V_720: [1, 12] },
                INTERLACED: { V_1080: [1, 12], V_576: [0.5, 6], V_480: [0.5, 6] },
            },
            High: {
                PROGRESSIVE: { V_2160: [4, 120], V_1080: [1, 100], V_720: [1, 30] },
                INTERLACED: { V_1080: [1, 30], V_576: [0.5, 6], V_480: [0.5, 6] },
            },
        },
        LOW: {
            I_ONLY: {
                PROGRESSIVE: { V_2160: [150, 160], V_1080: [50, 160], V_720: [10, 50] },
                INTERLACED: { V_1080: [25, 100], V_576: [5, 15], V_480: [5, 15] },
            },
            PROGRESSIVE: { V_2160: [20, 160], V_1080: [3, 160], V_720: [2, 50] },
            INTERLACED: { V_1080: [2, 100], V_576: [1, 15], V_480: [1, 15] },
        },
        ULL: {
            PROGRESSIVE: { V_2160: [20, 95], V_1080: [15, 80], V_720: [10, 80] },
            INTERLACED: { V_1080: [10, 80], V_576: [5, 60], V_480: [5, 60] },
        },
    },
};

export function bitrateRange(profile) {
    const { codec, latency, cparams, resolution, gop } = profile || {};
    if (!resolution || !gop || !["AVC", "HEVC"].includes(codec) || !validFormat(profile)) return null;
    if (!["PROGRESSIVE", "INTERLACED"].includes(resolution.scan)) return null;
    if (codec === "AVC" && !cparams?.avc) return null;
    if (codec === "HEVC" && (cparams?.hevc?.level !== "AUTO" ||
        !["Main", "High"].includes(cparams.hevc.tier))) return null;

    let rule = ranges[codec]?.[latency];
    if (!rule) return null;
    if (latency === "NORMAL") {
        if (gop.structure !== "IPB") return null;
        if (codec === "HEVC") rule = rule[cparams.hevc.tier];
    } else if (latency === "LOW") {
        if (!["IP", "I_ONLY"].includes(gop.structure)) return null;
        if (codec === "HEVC" && cparams.hevc.tier !== "High") return null;
        if (gop.structure === "I_ONLY") {
            rule = codec === "HEVC" ? rule.I_ONLY[resolution.scan] : rule.I_ONLY;
            const result = rule?.[resolution.vertical];
            return result ? { min: result[0], max: result[1] } : null;
        }
    } else if (latency === "ULL") {
        if (gop.structure !== "GDR" || (codec === "HEVC" && cparams.hevc.tier !== "High")) return null;
    }
    const result = rule?.[resolution.scan]?.[resolution.vertical];
    return result ? { min: result[0], max: result[1] } : null;
}

export function validBitrate(profile) {
    const range = bitrateRange(profile);
    const variant = profile?.bitrate;
    if (!variant || Object.hasOwn(variant, "cbr") === Object.hasOwn(variant, "cvbr")) return false;
    const bitrate = Object.hasOwn(variant, "cbr") ? variant.cbr : variant.cvbr?.maxBitrate;
    return range && Number.isInteger(bitrate) && bitrate >= range.min * 1000000 && bitrate <= range.max * 1000000;
}

export function validFormat(profile) {
    const resolution = profile?.resolution;
    const formats = {
        V_1080: { horizontal: "H_1920", fps: ["FPS_25", "FPS_29_97", "FPS_30", "FPS_50", "FPS_59_94", "FPS_60"] },
        V_720: { horizontal: "H_1280", fps: ["FPS_29_97", "FPS_50", "FPS_59_94", "FPS_60"] },
        V_576: { horizontal: "H_720", fps: ["FPS_25"] },
        V_480: { horizontal: "H_720", fps: ["FPS_29_97"] },
        V_2160: { horizontal: "H_3840", fps: ["FPS_25", "FPS_29_97", "FPS_30", "FPS_50", "FPS_59_94", "FPS_60"] },
    };
    const format = formats[resolution?.vertical];
    if (!format || format.horizontal !== resolution.horizontal || !format.fps.includes(resolution.fps)) return false;
    if (resolution.vertical === "V_2160" && profile.codec !== "HEVC") return false;
    if (resolution.scan === "INTERLACED") {
        return ["V_1080", "V_576", "V_480"].includes(resolution.vertical) &&
            ["FPS_25", "FPS_29_97"].includes(resolution.fps);
    }
    return resolution.scan === "PROGRESSIVE" && ["V_720", "V_1080", "V_2160"].includes(resolution.vertical);
}

export function setLatency(profile, latency) {
    if (!["NORMAL", "LOW", "ULL"].includes(latency) || !["AVC", "HEVC"].includes(profile.codec) ||
        !profile.gop || !profile.resolution || (profile.codec === "HEVC" && !profile.cparams?.hevc)) {
        throw new Error("Cannot change latency for this video profile; use the Appear UI");
    }
    profile.latency = latency;
    profile.gop.structure = latency === "NORMAL" ? "IPB" : latency === "LOW" ? "IP" : "GDR";
    profile.gop.maxBframes = latency === "NORMAL"
        ? profile.codec === "HEVC" ? (profile.resolution.scan === "INTERLACED" ? 4 : 8) : 2
        : 0;
    profile.gop.size = latency === "NORMAL" ? (profile.codec === "HEVC" ? profile.gop.maxBframes * 8 : 15) : 64;
    profile.gop.ldb = false;
    profile.gop.hierarchical = profile.codec === "HEVC";
    if (latency === "ULL") {
        profile.gop.gopMode = "Static";
        profile.gop.idrOnSceneChange = {};
    }
    if (profile.codec === "HEVC" && latency !== "NORMAL") profile.cparams.hevc.tier = "High";
}
