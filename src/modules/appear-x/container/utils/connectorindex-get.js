"use strict";

module.exports = (service) => {
    const source = service?.value?.video?.source;
    const connector = source?.sdi?.connectors;
    if (Object.keys(source || {}).length !== 1 || typeof connector !== "string" || !connector.startsWith("SDI_")) return null;
    const index = ["1A", "1B", "1C", "1D", "2A", "2B", "2C", "2D"].indexOf(connector.slice(4));
    return index < 0 ? null : index;
};
