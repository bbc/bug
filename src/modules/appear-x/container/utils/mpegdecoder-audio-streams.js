"use strict";

const logger = require("@core/logger")(module);

module.exports = (audios, status) => {
    let components = status?.components?.value?.components;
    const redundancy = status?.tsInputRedundancy?.value;
    if (redundancy) {
        const sources = redundancy.sourceStatus;
        const active = Array.isArray(sources) ? sources.filter((source) => source?.value?.active === true) : [];
        components = active.length === 1 && active[0].value.present === true
            ? active[0].value.components?.components
            : null;
    }

    if (!Array.isArray(components)) {
        return { incoming: null, consumed: Array.isArray(audios) && audios.length === 0 ? 0 : null };
    }
    if (components.some((item) =>
        typeof item?.componentType !== "string" || !Number.isInteger(item.pid) || item.pid < 0 || item.pid > 8191
    )) {
        logger.debug("Decoder input component status is invalid");
        return { incoming: null, consumed: Array.isArray(audios) && audios.length === 0 ? 0 : null };
    }

    const audioTypes = ["MPEG_AUDIO", "AC_3", "AAC", "EAC3", "S302M"];
    const incomingPids = new Set(
        components.filter((item) => audioTypes.includes(item.componentType)).map((item) => item.pid)
    );
    if (!Array.isArray(audios)) return { incoming: incomingPids.size, consumed: null };
    if (audios.length === 0) return { incoming: incomingPids.size, consumed: 0 };

    const audioStatus = status?.audio?.value?.audios;
    if (!Array.isArray(audioStatus) || audioStatus.length !== audios.length ||
        new Set(audios.map((audio) => audio?.main?.uid)).size !== audios.length) {
        return { incoming: incomingPids.size, consumed: null };
    }
    const consumedPids = new Set();
    for (const audio of audios) {
        const uid = audio?.main?.uid;
        if (!Number.isSafeInteger(uid)) return { incoming: incomingPids.size, consumed: null };
        const matches = audioStatus.filter((entry) => entry?.main?.uid === uid);
        if (matches.length !== 1) return { incoming: incomingPids.size, consumed: null };
        const entry = matches[0];
        const active = entry.active === "MAIN" ? entry.main : entry.active === "BACKUP" ? entry.backup?.value : null;
        const pid = active?.source?.pid?.value;
        if (!Number.isInteger(pid) || !incomingPids.has(pid)) {
            return { incoming: incomingPids.size, consumed: null };
        }
        consumedPids.add(pid);
    }
    return { incoming: incomingPids.size, consumed: consumedPids.size };
};
