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

const getInternalSources = (inputServices) => inputServices.flatMap((service) => {
    if (service?.value?.nodeType !== "Flow::FlowSource::CoderOutput::") return [];
    return (Array.isArray(service.value.sources) ? service.value.sources : [])
        .filter((source) =>
            typeof source?.key === "string" && source.key.trim() &&
            typeof source.value?.name === "string" && source.value.name.trim() &&
            source.value.isPresent === true
        )
        .map((source) => ({
            id: source.key,
            label: [service.value.name, source.value.name].filter(Boolean).join(" - "),
        }));
});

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

const isSupportedIpInput = (input) => {
    const transport = input?.value?.transportSettings;
    const udpInput = transport?.udp?.input;
    if (!transport || typeof transport !== "object" || Array.isArray(transport) ||
        !udpInput || typeof udpInput !== "object" || Array.isArray(udpInput)) return false;
    const variants = Object.keys(udpInput);
    const expected = variants.length === 1 && variants[0] === "single" ? 1 :
        variants.length === 1 && variants[0] === "seamless" ? 2 : 0;
    const { paths, addressesKnown } = getInputPaths(input);
    return Object.keys(transport).length === 1 && Object.hasOwn(transport, "udp") &&
        expected > 0 && paths.length === expected && addressesKnown;
};

const getIpAutoFirstSource = (inputId, inputServices) => {
    const owners = inputServices.filter((service) =>
        service?.key === inputId && typeof service.value?.nodeType === "string" &&
        service.value.nodeType.startsWith("Flow::FlowSource::IpInputProxy::")
    );
    if (owners.length !== 1 || !Array.isArray(owners[0].value.sources)) return null;
    const sources = owners[0].value.sources.filter((source) =>
        source?.value?.name === "Auto First Service" && source.value.isPresent === true &&
        typeof source.key === "string" && source.key.trim()
    );
    return sources.length === 1 ? sources[0].key : null;
};

const getInputBitrate = (input, index) => {
    const udp = input?.value?.transportSettings?.udp?.input;
    const rawBitrate = udp?.single
        ? input.status?.bitrates?.value?.totalFlowBitrate
        : input.status?.seamlessStatus?.value?.[index === 0 ? "portA" : "portB"]?.value?.bitrate;
    const bitrate = typeof rawBitrate === "string" && rawBitrate.trim() ? Number(rawBitrate) : rawBitrate;
    return Number.isFinite(bitrate) && bitrate >= 0 ? bitrate : null;
};

module.exports = {
    getSourceDetails, getInternalSources, getInputIds, getInputPaths, getInputBitrate,
    isSupportedIpInput, getIpAutoFirstSource,
};
