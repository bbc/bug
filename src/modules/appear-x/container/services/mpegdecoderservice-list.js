"use strict";

const mongoSingle = require("@core/mongo-single");
const getConnectorIndex = require("@utils/connectorindex-get");
const logger = require("@core/logger")(module);

const getDecoderOutput = (decoder) => {
    const destination = decoder.value.video?.destination;
    const connector = destination?.sdi?.connectors;
    const match = typeof connector === "string" && /^SDI_([0-9]+)([A-D])([A-D])?$/.exec(connector);
    const port = match ? `${match[1]}${match[2]}${match[3] ? `/${match[3]}` : ""}` : null;
    return {
        id: decoder.key,
        label: decoder.value.label,
        enabled: decoder.value.enabled,
        slot: decoder.value.slot,
        connector,
        connectorIndex: getConnectorIndex(decoder, "destination"),
        slotPort: port && Number.isInteger(decoder.value.slot)
            ? `Slot ${decoder.value.slot} Port ${port}`
            : null,
        videoProfileId: decoder.value.video?.profile?.id,
    };
};

module.exports = async () => {
    try {
        const [ipInputs, inputServices, decoderServices] = await Promise.all([
            mongoSingle.get("mpegIpInputs"),
            mongoSingle.get("mpegDecoderInputServices"),
            mongoSingle.get("mpegDecoderServices"),
        ]);
        if (!Array.isArray(ipInputs)) {
            throw new Error("IP input data is unavailable");
        }
        if (ipInputs.some((input) =>
            typeof input?.key !== "string" || !input.key.trim() || !input.value || typeof input.value !== "object"
        )) {
            throw new Error("IP input data contains invalid entries");
        }

        const decoders = Array.isArray(decoderServices)
            ? decoderServices.filter((service) => service?.value?.coderType === "DECODER")
            : [];
        const sourceDetails = new Map();
        for (const service of Array.isArray(inputServices) ? inputServices : []) {
            const ownerType = service?.value?.nodeType;
            if (typeof service?.key === "string") {
                sourceDetails.set(service.key, { ownerType, name: service.value?.name });
            }
            for (const source of Array.isArray(service?.value?.sources) ? service.value.sources : []) {
                if (typeof source?.key === "string") {
                    sourceDetails.set(source.key, { ownerType, name: source.value?.name });
                }
            }
        }
        const hasInternalSource = (decoder) => {
            const sources = decoder.value.video?.source?.ts?.sources;
            return Array.isArray(sources) && sources.some((source) =>
                sourceDetails.get(source?.value)?.ownerType === "Flow::FlowSource::CoderOutput::"
            );
        };
        const getInternalServiceNames = (decoder) => {
            const sources = decoder.value.video?.source?.ts?.sources;
            return [...new Set((Array.isArray(sources) ? sources : [])
                .map((source) => sourceDetails.get(source?.value))
                .filter((source) => source?.ownerType === "Flow::FlowSource::CoderOutput::" &&
                    typeof source.name === "string")
                .map((source) => source.name.split(" - ", 1)[0].trim())
                .filter(Boolean))];
        };
        const hasAutoFirstSource = (decoder) => {
            const sources = decoder.value.video?.source?.ts?.sources;
            return Array.isArray(sources) && sources.some((source) =>
                sourceDetails.get(source?.value)?.name === "Auto First Service"
            );
        };
        const decoderSourcesKnown = Array.isArray(decoderServices) && decoderServices.every((service) => {
            if (service?.value?.coderType !== "DECODER") return typeof service?.value?.coderType === "string";
            const source = service.value.video?.source;
            if (!source || Object.keys(source).length !== 1) return false;
            if (!source.ts) return Boolean(source.sdi || source.ip);
            return Array.isArray(source.ts.sources) && source.ts.sources.length > 0 &&
                source.ts.sources.every((entry) => typeof entry?.value === "string" && entry.value.trim());
        });

        const inputRows = ipInputs.map((input) => {
            const services = Array.isArray(inputServices)
                ? inputServices.filter((service) => service?.key === input.key)
                : [];
            const sources = services.flatMap((service) =>
                Array.isArray(service?.value?.sources) ? service.value.sources : []
            );
            const outputsKnown = decoderSourcesKnown && services.length > 0 &&
                services.every((service) => Array.isArray(service?.value?.sources) && service.value.sources.length > 0) &&
                sources.every((source) => typeof source?.key === "string" && source.key.trim());
            const sourceKeys = new Set(sources.map((source) => source?.key).filter((key) => typeof key === "string" && key.trim()));
            const serviceNames = [...new Set(sources
                .filter((source) => typeof source?.value?.nodeType === "string" &&
                    source.value.nodeType.startsWith("Flow::FlowSource::ServiceSource::"))
                .map((source) => source.value.name)
                .filter((name) => typeof name === "string" && name.trim()))];

            const transportSettings = input?.value?.transportSettings;
            const udp = transportSettings?.udp?.input;
            const paths = udp?.single ? [udp.single] : udp?.seamless ? [udp.seamless.a, udp.seamless.b] : [];
            const addressesKnown = Object.keys(transportSettings || {}).length === 1 &&
                Object.keys(udp || {}).length === 1 && paths.length > 0 && paths.every((path) =>
                    typeof path?.destination?.address === "string" && path.destination.address.trim() &&
                    Number.isInteger(path.destination.port)
                );
            const addresses = paths.filter((path) =>
                typeof path?.destination?.address === "string" && path.destination.address.trim() &&
                Number.isInteger(path.destination.port)
            ).map((path) => ({
                interfaceId: path.interfaceId,
                address: path.destination.address,
                port: path.destination.port,
                isRtp: path.rtp,
            }));

            const matchingDecoders = decoders.filter((decoder) => {
                const decoderSources = decoder.value.video?.source?.ts?.sources;
                return Array.isArray(decoderSources) && decoderSources.some((source) => sourceKeys.has(source?.value));
            });
            const outputs = matchingDecoders.map(getDecoderOutput).filter((output) => output.slotPort);
            const thumbnailOutput = outputs
                .filter((output) => output.enabled === true && Number.isInteger(output.slot) && output.connectorIndex !== null)
                .sort((a, b) => a.slot - b.slot || a.connectorIndex - b.connectorIndex ||
                    String(a.id || "").localeCompare(String(b.id || "")))[0];

            return {
                id: input.key,
                label: input.value?.label,
                enabled: input.value?.enabled,
                slot: input.slot,
                serviceNames,
                autoFirst: matchingDecoders.some(hasAutoFirstSource),
                transport: Object.keys(transportSettings || {}).join(", ").toUpperCase() || "Unknown",
                addressesKnown,
                addresses,
                outputsKnown,
                outputs,
                thumbnail: thumbnailOutput ? {
                    slot: thumbnailOutput.slot,
                    connectorIndex: thumbnailOutput.connectorIndex,
                    slotPort: thumbnailOutput.slotPort,
                } : null,
            };
        }).filter((input) => input.outputs.length > 0);

        const listedDecoderIds = new Set(inputRows.flatMap((input) => input.outputs.map((output) => output.id)));
        const unlinkedDecoders = decoders.flatMap((decoder) => {
            const output = getDecoderOutput(decoder);
            if (listedDecoderIds.has(output.id) || !output.slotPort) return [];

            const addressesInternal = hasInternalSource(decoder);
            const thumbnail = output.enabled === true && Number.isInteger(output.slot) && output.connectorIndex !== null
                ? {
                    slot: output.slot,
                    connectorIndex: output.connectorIndex,
                    slotPort: output.slotPort,
                }
                : null;

            return [{
                id: decoder.key,
                label: decoder.value.label,
                enabled: decoder.value.enabled,
                slot: decoder.value.slot,
                serviceNames: getInternalServiceNames(decoder),
                autoFirst: hasAutoFirstSource(decoder),
                transport: "Unknown",
                addressesInternal,
                addressesKnown: addressesInternal,
                addresses: [],
                outputsKnown: true,
                outputs: [output],
                thumbnail,
            }];
        });

        return [...inputRows, ...unlinkedDecoders]
            .sort((a, b) => (a.label || "").localeCompare(b.label || "", "en", { sensitivity: "base" }));
    } catch (error) {
        logger.error(`Failed to list MPEG decoder inputs: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
