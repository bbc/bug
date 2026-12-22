"use strict";

const logger = require("@core/logger")(module);

module.exports = (status) => {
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
        return null;
    }
    if (components.some((item) =>
        typeof item?.componentType !== "string" || !Number.isInteger(item.pid) || item.pid < 0 || item.pid > 8191
    )) {
        logger.debug("Decoder input component status is invalid");
        return null;
    }

    const audioTypes = ["MPEG_AUDIO", "AC_3", "AAC", "EAC3", "S302M"];
    return new Set(
        components.filter((item) => audioTypes.includes(item.componentType)).map((item) => item.pid)
    ).size;
};
