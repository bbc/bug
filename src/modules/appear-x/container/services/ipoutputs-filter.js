"use strict";

const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (inputServiceKeys, outputs) => {
    try {
        const mpegIpOutputs = outputs ?? (await mongoSingle.get("mpegIpOutputs"));

        return mpegIpOutputs.filter((ipo) => {
            const settings = ipo.value?.outputSettings;
            const whitelist = settings?.tsWhitelistMode;
            const multiplex = [
                ...(whitelist?.dvbMode?.source?.multiplex || []),
                ...(whitelist?.mpegMode?.source?.multiplex || []),
                ...(whitelist?.atscMode?.source?.multiplex || []),
            ];
            const sources = [
                settings?.rawMode,
                settings?.tsBlacklistMode,
                whitelist?.sptsMode?.source,
                ...multiplex.flatMap((entry) => [entry?.service, entry?.program, entry?.channel, entry?.emm, entry?.externalPid]),
                ...(settings?.tsBlacklistMode?.externalPids || []),
            ];
            return sources.some((source) =>
                inputServiceKeys.includes(source?.source) ||
                source?.inputRedundancy?.backups?.some((key) => inputServiceKeys.includes(key))
            );
        });
    } catch (error) {
        logger.error(`Failed to filter IP outputs: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
