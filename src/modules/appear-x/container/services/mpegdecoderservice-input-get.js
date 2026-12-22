"use strict";

const mongoSingle = require("@core/mongo-single");
const { isIPv4 } = require("node:net");
const ipOutputsFilter = require("@services/ipoutputs-filter");
const {
    getInputPaths, getInternalSources, getSourceDetails, isSupportedIpInput, getIpAutoFirstSource,
} = require("@utils/mpegdecoder-inputs");
const logger = require("@core/logger")(module);

const internalSourceType = "Flow::FlowSource::CoderOutput::";

const getSourceName = (source) =>
    [source?.name, source?.parentName].find((name) => typeof name === "string" && name.trim())?.trim() ?? null;

const getInterfaceName = (ipInterfaces, interfaceId) => {
    if (!Array.isArray(ipInterfaces)) return null;
    const name = ipInterfaces.find((ipInterface) => ipInterface?.key === interfaceId)?.value?.name;
    return typeof name === "string" && name.trim() ? name.trim() : null;
};

const getDecoderSources = (decoder, sourceDetails, ipInputsById) => {
    const sourceConfig = decoder.value.video?.source;
    if (!sourceConfig || typeof sourceConfig !== "object" || Array.isArray(sourceConfig)) {
        return { state: "unavailable", message: "Decoder source data is unavailable." };
    }

    const variants = Object.keys(sourceConfig);
    if (variants.length !== 1 || variants[0] !== "ts") {
        return {
            state: "unsupported",
            sourceTypes: variants,
            message: "This decoder source type is not supported here. Manage it in the Appear UI.",
        };
    }

    const sources = sourceConfig.ts?.sources;
    if (!Array.isArray(sources)) {
        return { state: "unavailable", message: "Decoder source data is incomplete." };
    }
    if (sources.length === 0) return { state: "empty" };

    const resolved = sources.map((source) => {
        const detail = typeof source?.value === "string" ? sourceDetails.get(source.value) : null;
        if (!detail) return { state: "unavailable", name: null };

        const name = getSourceName(detail);
        const input = ipInputsById.get(detail.inputId);
        if (input) return { state: "external", name, input };
        if (detail.ownerType === internalSourceType) return { state: "internal", name };
        if (detail.ownerType?.startsWith("Flow::FlowSource::IpInputProxy::")) {
            return { state: "unavailable", name };
        }
        return { state: "unsupported", name };
    });

    if (resolved.length > 1) {
        return {
            state: "multiple",
            sources: resolved.map(({ state, name }) => ({ state, name })),
            message: "Multiple decoder sources are configured. Manage them in the Appear UI.",
        };
    }
    if (resolved[0].state !== "external" && resolved[0].state !== "internal") {
        return {
            state: resolved[0].state,
            sources: resolved.map(({ state, name }) => ({ state, name })),
            message:
                resolved[0].state === "unavailable"
                    ? "The selected source could not be resolved from current device data."
                    : "This source type is not supported here. Manage it in the Appear UI.",
        };
    }

    return { state: resolved[0].state, sources: resolved };
};

const getInputConfiguration = (input, ipInterfaces) => {
    const value = input.value;
    const transportSettings = value.transportSettings;
    const transportTypes =
        transportSettings && typeof transportSettings === "object" && !Array.isArray(transportSettings)
            ? Object.keys(transportSettings)
            : [];
    const udpInput = transportSettings?.udp?.input;
    const inputVariants =
        udpInput && typeof udpInput === "object" && !Array.isArray(udpInput) ? Object.keys(udpInput) : [];
    const { paths } = getInputPaths(input);
    const variant = inputVariants.length === 1 ? inputVariants[0] : null;
    const supported = isSupportedIpInput(input);

    return {
        supported,
        label: typeof value.label === "string" && value.label.trim() ? value.label.trim() : null,
        transport: transportTypes.join(", ") || null,
        seamless: variant === "seamless",
        inputBufferSize:
            Number.isInteger(transportSettings?.udp?.inputBufferSize) &&
            transportSettings.udp.inputBufferSize >= 0
                ? transportSettings.udp.inputBufferSize
                : null,
        paths: paths.map((path) => ({
            interfaceId: path?.interfaceId ?? null,
            interfaceName: getInterfaceName(ipInterfaces, path?.interfaceId),
            address: path?.destination?.address ?? null,
            port: Number.isInteger(path?.destination?.port) ? path.destination.port : null,
            fec: typeof path?.fec === "boolean" ? path.fec : null,
        })),
    };
};

const getExternalSources = async (
    ipInputs,
    inputServices,
    ipInterfaces,
    decoderServices,
    sourceDetails,
    ipOutputs,
    decoderId
) =>
    Promise.all(ipInputs.map(async (input) => {
        const configuration = getInputConfiguration(input, ipInterfaces);
        const sourceId = getIpAutoFirstSource(input.key, inputServices);
        const usage = await getSharedStatus({
            inputId: input.key,
            currentDecoderId: decoderId,
            decoderServices,
            inputServices,
            sourceDetails,
            ipOutputs,
        });
        return {
            id: input.key,
            slot: input.slot,
            sourceId,
            sourceName: "Auto First Service",
            ...configuration,
            selectable: configuration.supported && input.value.enabled === true && !!sourceId,
            unavailableReason: !configuration.supported ? "Unsupported IP input" :
                input.value.enabled !== true ? "Input is disabled" :
                    !sourceId ? "Auto First source unavailable" : null,
            shared: usage.shared,
            usage: usage.shared ? "In use" : usage.sharedStatus === "Unknown" ? "Usage unknown" : "No use reported",
        };
    }));

const getSharedStatus = async ({
    inputId,
    currentDecoderId,
    decoderServices,
    inputServices,
    sourceDetails,
    ipOutputs,
}) => {
    const decoderIds = new Set();
    let decoderUsageKnown = true;
    for (const decoder of decoderServices) {
        if (decoder?.value?.coderType !== "DECODER") continue;
        const source = decoder.value.video?.source;
        const sources = source?.ts?.sources;
        if (!source || Object.keys(source).length !== 1 || !Array.isArray(sources)) {
            decoderUsageKnown = false;
            continue;
        }
        if (sources.some((entry) => typeof entry?.value !== "string" || !sourceDetails.has(entry.value))) {
            decoderUsageKnown = false;
        }
        if (sources.some((source) => sourceDetails.get(source?.value)?.inputId === inputId)) {
            decoderIds.add(decoder.key);
        }
    }

    const otherDecoderUses = [...decoderIds].some((id) => id !== currentDecoderId);
    const owners = inputServices.filter((service) =>
        service?.key === inputId &&
        typeof service.value?.nodeType === "string" &&
        service.value.nodeType.startsWith("Flow::FlowSource::IpInputProxy::")
    );
    const sourceKeys = owners.length === 1 && Array.isArray(owners[0].value.sources)
        ? owners[0].value.sources.map((source) => source?.key)
        : [];
    const outputUsageKnown =
        Array.isArray(ipOutputs) &&
        owners.length === 1 &&
        Array.isArray(owners[0].value.sources) &&
        sourceKeys.every((key) => typeof key === "string" && key.trim());
    const outputs = outputUsageKnown
        ? await ipOutputsFilter([inputId, ...sourceKeys], ipOutputs)
        : [];
    const outputUsesInput = outputs.length > 0;
    const isShared = outputUsesInput || otherDecoderUses;

    return {
        shared: isShared ? true : null,
        sharedStatus:
            isShared
                ? "Shared"
                : outputUsageKnown && decoderUsageKnown
                  ? "No output use or other decoder use found in available data"
                  : "Unknown",
    };
};

module.exports = async (serviceId) => {
    try {
        const [decoderServices, inputServices, ipInputs, ipInterfaces, ipOutputs, ipInputInterfaces] = await Promise.all([
            mongoSingle.get("mpegDecoderServices"),
            mongoSingle.get("mpegDecoderInputServices"),
            mongoSingle.get("mpegIpInputs"),
            mongoSingle.get("ipInterfaces"),
            mongoSingle.get("mpegIpOutputs"),
            mongoSingle.get("ipInputInterfaces"),
        ]);
        if (!Array.isArray(decoderServices)) throw new Error("Decoder service data is unavailable");
        if (!Array.isArray(inputServices)) throw new Error("Decoder input service data is unavailable");
        if (!Array.isArray(ipInputs)) throw new Error("IP input data is unavailable");
        if (inputServices.some((service) =>
            typeof service?.key !== "string" ||
            !service.key.trim() ||
            !service.value ||
            typeof service.value !== "object" ||
            Array.isArray(service.value)
        )) {
            throw new Error("Decoder input service data contains invalid entries");
        }
        if (ipInputs.some((input) =>
            typeof input?.key !== "string" ||
            !input.key.trim() ||
            !input.value ||
            typeof input.value !== "object" ||
            Array.isArray(input.value)
        )) {
            throw new Error("IP input data contains invalid entries");
        }
        if (decoderServices.some((service) =>
            typeof service?.key !== "string" ||
            !service.key.trim() ||
            !service.value ||
            typeof service.value !== "object" ||
            Array.isArray(service.value)
        )) {
            throw new Error("Decoder service data contains invalid entries");
        }

        const decoder = decoderServices.find(
            (entry) => entry?.key === serviceId && entry.value?.coderType === "DECODER"
        );
        if (!decoder) throw new Error("Decoder service not found");

        const sourceDetails = getSourceDetails(inputServices);
        const ipInputsById = new Map(ipInputs.map((input) => [input.key, input]));
        const interfaces = (Array.isArray(ipInputInterfaces) ? ipInputInterfaces : [])
            .filter((ipInterface) =>
                Number.isInteger(ipInterface?.slot) && typeof ipInterface.key === "string" &&
                (ipInterface.value?.ipv4?.enabled === true || ipInterface.value?.ipv6?.enabled === true) &&
                isIPv4(ipInterface.value?.ipv4?.ipAddress || "") &&
                ipInterface.value.ipv4.ipAddress !== "0.0.0.0"
            )
            .map((ipInterface) => ({
                id: ipInterface.key,
                slot: ipInterface.slot,
                name: ipInterface.value.name,
                address: ipInterface.value.ipv4.ipAddress,
                enabled: true,
            }));
        const resolved = getDecoderSources(decoder, sourceDetails, ipInputsById);
        if (resolved.state !== "external") {
            const externalSources = getExternalSources(
                ipInputs, inputServices, ipInterfaces, decoderServices, sourceDetails, ipOutputs, decoder.key
            );
            if (resolved.state === "empty") {
                return {
                    ...resolved,
                    internalSources: getInternalSources(inputServices),
                    externalSources: await externalSources,
                    interfaces,
                };
            }
            if (resolved.state === "internal") {
                const source = resolved.sources[0];
                const matchingRef = decoder.value.video?.source?.ts?.sources?.[0]?.value;
                const parent = sourceDetails.get(matchingRef)?.parentName;
                const parentName = typeof parent === "string" ? parent.trim() : null;
                const otherDecoders = decoderServices.some((other) =>
                    other?.key !== decoder.key &&
                    other?.value?.coderType === "DECODER" &&
                    other.value.video?.source?.ts?.sources?.some((entry) => entry?.value === matchingRef)
                );
                return {
                    ...resolved,
                    sourceName: source?.name,
                    sourceLabel: [parentName !== source?.name && parentName, source?.name].filter(Boolean).join(" - ") || null,
                    sourceId: matchingRef,
                    internalSources: getInternalSources(inputServices),
                    externalSources: await externalSources,
                    interfaces,
                    shared: otherDecoders ? true : null,
                    sharedStatus: otherDecoders
                        ? "Shared with another decoder"
                        : "No other decoder use found in available data",
                };
            }
            return resolved;
        }

        const source = resolved.sources[0];
        const input = source.input;
        const configuration = getInputConfiguration(input, ipInterfaces);
        if (!configuration.supported) {
            return {
                state: "unsupported",
                message: "This IP input configuration is not supported here. Manage it in the Appear UI.",
                sourceName: source.name,
                inputLabel: configuration.label,
                transport: configuration.transport,
            };
        }

        const shared = getSharedStatus({
            inputId: input.key,
            currentDecoderId: decoder.key,
            decoderServices,
            inputServices,
            sourceDetails,
            ipOutputs,
        });
        const sharedStatus = await shared;
        return {
            state: "external",
            inputId: input.key,
            slot: input.slot,
            sourceId: decoder.value.video.source.ts.sources[0].value,
            sourceName: source.name,
            label: configuration.label,
            seamless: configuration.seamless,
            inputBufferSize: configuration.inputBufferSize,
            paths: configuration.paths,
            ...sharedStatus,
            interfaceNamesKnown: configuration.paths.every((path) => typeof path.interfaceName === "string"),
            internalSources: getInternalSources(inputServices),
            externalSources: await getExternalSources(
                ipInputs, inputServices, ipInterfaces, decoderServices, sourceDetails, ipOutputs, decoder.key
            ),
            interfaces,
        };
    } catch (error) {
        logger.error(`Failed to get decoder input for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
