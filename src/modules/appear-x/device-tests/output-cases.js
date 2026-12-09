function outputReferences(output) {
    const mapping = output.value?.outputSettings;
    const whitelist = mapping?.tsWhitelistMode;
    const references = [];
    const add = (source) => {
        if (source?.source) references.push(source.source);
        if (Array.isArray(source?.inputRedundancy?.backups)) references.push(...source.inputRedundancy.backups);
    };

    add(mapping?.rawMode);
    add(mapping?.tsBlacklistMode);
    for (const source of mapping?.tsBlacklistMode?.externalPids || []) add(source);
    add(whitelist?.sptsMode?.source);
    for (const [mode, type] of [["dvbMode", "service"], ["mpegMode", "program"], ["atscMode", "channel"]]) {
        for (const entry of whitelist?.[mode]?.source?.multiplex || []) {
            add(entry[type]);
            add(entry.emm);
            add(entry.externalPid);
        }
    }
    return references;
}

function isReadOnly(output) {
    const udp = output.value.transportSettings?.udp;
    const multiplex = output.value.outputSettings?.tsWhitelistMode?.dvbMode?.source?.multiplex;
    const redundancy = multiplex?.[0]?.service?.inputRedundancy;
    return !udp || !Array.isArray(multiplex) || multiplex.length !== 1 ||
        !multiplex[0]?.service || (redundancy?.mode && redundancy.mode !== "Disabled") ||
        !!redundancy?.backups?.length;
}

function variants(output, sourceKeys) {
    const mapping = output.value.outputSettings;
    const whitelist = mapping?.tsWhitelistMode;
    const udp = output.value.transportSettings?.udp;
    const multiplex = whitelist?.dvbMode?.source?.multiplex;
    return {
        udpSingle: !!udp?.output?.single,
        udpCloned: !!udp?.output?.cloned,
        nonUdp: !udp,
        dvb: !!whitelist?.dvbMode,
        mpeg: !!whitelist?.mpegMode,
        atsc: !!whitelist?.atscMode,
        spts: !!whitelist?.sptsMode,
        raw: !!mapping?.rawMode,
        blacklist: !!mapping?.tsBlacklistMode,
        dvbFirstServiceBackup: !!multiplex?.[0]?.service?.inputRedundancy?.backups?.some((key) => sourceKeys.includes(key)),
    };
}

module.exports = { outputReferences, isReadOnly, variants };
