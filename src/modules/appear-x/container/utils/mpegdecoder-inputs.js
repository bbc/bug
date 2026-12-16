"use strict";

const getSourceDetails = (inputServices) => {
    const sourceDetails = new Map();
    for (const service of inputServices) {
        const ownerType = service?.value?.nodeType;
        if (typeof service?.key === "string") {
            sourceDetails.set(service.key, { ownerType, name: service.value?.name, inputId: service.key });
        }
        for (const source of Array.isArray(service?.value?.sources) ? service.value.sources : []) {
            if (typeof source?.key === "string") {
                sourceDetails.set(source.key, {
                    ownerType,
                    name: source.value?.name,
                    parentName: service.value?.name,
                    inputId: service.key,
                });
            }
        }
    }
    return sourceDetails;
};

const getInputIds = (decoder, sourceDetails) => {
    const sources = decoder.value.video?.source?.ts?.sources;
    return new Set((Array.isArray(sources) ? sources : []).map((source) => sourceDetails.get(source?.value)?.inputId));
};

const getInputPaths = (input) => {
    const transportSettings = input?.value?.transportSettings;
    const udp = transportSettings?.udp?.input;
    const paths = udp?.single ? [udp.single] : udp?.seamless ? [udp.seamless.a, udp.seamless.b] : [];
    const addressesKnown =
        Object.keys(transportSettings || {}).length === 1 &&
        Object.keys(udp || {}).length === 1 &&
        paths.length > 0 &&
        paths.every(
            (path) =>
                typeof path?.destination?.address === "string" &&
                path.destination.address.trim() &&
                Number.isInteger(path.destination.port)
        );
    return { paths, addressesKnown };
};

const getInputBitrate = (input, index) => {
    const udp = input?.value?.transportSettings?.udp?.input;
    const rawBitrate = udp?.single
        ? input.status?.bitrates?.value?.totalFlowBitrate
        : input.status?.seamlessStatus?.value?.[index === 0 ? "portA" : "portB"]?.value?.bitrate;
    const bitrate = typeof rawBitrate === "string" && rawBitrate.trim() ? Number(rawBitrate) : rawBitrate;
    return Number.isFinite(bitrate) && bitrate >= 0 ? bitrate : null;
};

module.exports = { getSourceDetails, getInputIds, getInputPaths, getInputBitrate };
