const logger = require("@core/logger")(module);

module.exports = (output) => {
    if (!output?.value) {
        logger.warning("Cannot edit output without a value");
        return false;
    }
    const multiplex = output.value?.outputSettings?.tsWhitelistMode?.dvbMode?.source?.multiplex;
    const udp = output.value?.transportSettings?.udp;
    return (
        Array.isArray(multiplex) &&
        multiplex.length === 1 &&
        !!multiplex[0]?.service &&
        !!udp?.settings &&
        !!(udp?.output?.single || udp?.output?.cloned)
    );
};
