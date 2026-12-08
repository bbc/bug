const logger = require("@core/logger")(module);

module.exports = (output) => {
    if (!output?.value) {
        logger.warning("Cannot edit output without a value");
        return false;
    }
    const mapping = output.value?.outputSettings;
    const whitelist = mapping?.tsWhitelistMode;
    const multiplex = whitelist?.dvbMode?.source?.multiplex;
    const transport = output.value?.transportSettings;
    const udp = transport?.udp;
    const paths = udp?.output?.single ? [udp.output.single] : [udp?.output?.cloned?.a, udp?.output?.cloned?.b];
    const supportedPath = (path) => {
        if (
            typeof path?.destination?.address !== "string" ||
            !Number.isInteger(path.destination.port) ||
            typeof path.interfaceId !== "string" ||
            !path.fec
        ) return false;
        if (!path.fec.value) return !path.fecEnabled;
        const { mode, rows, columns } = path.fec.value;
        return (
            path.fecEnabled &&
            ["A", "B"].includes(mode) &&
            Number.isInteger(rows) && rows >= 4 && rows <= 20 &&
            Number.isInteger(columns) && columns >= 4 && columns <= 20
        );
    };
    return (
        Array.isArray(multiplex) &&
        multiplex.length === 1 &&
        Object.keys(mapping || {}).length === 1 &&
        Object.keys(whitelist || {}).length === 1 &&
        Object.keys(multiplex[0] || {}).length === 1 &&
        typeof multiplex[0]?.service?.source === "string" &&
        !!multiplex[0].service.source.trim() &&
        (!multiplex[0].service.inputRedundancy?.mode || multiplex[0].service.inputRedundancy.mode === "Disabled") &&
        !multiplex[0].service.inputRedundancy?.backups?.length &&
        Object.keys(transport || {}).length === 1 &&
        typeof udp?.settings?.rtp === "boolean" &&
        Object.keys(udp?.output || {}).length === 1 &&
        !!(udp?.output?.single || udp?.output?.cloned) &&
        paths.every(supportedPath) &&
        (paths.length === 1 || JSON.stringify(paths[0].fec) === JSON.stringify(paths[1].fec)) &&
        (!paths[0].fecEnabled || udp.settings.rtp === true)
    );
};
