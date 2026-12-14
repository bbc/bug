"use strict";

const mongoSingle = require("@core/mongo-single");
const getConnectorIndex = require("@utils/connectorindex-get");
const getVideoResolution = require("@utils/video-resolution");
const getChromaSampling = require("@utils/chroma-sampling-format");
const getAudioStatus = require("@utils/audio-status");
const getServiceActive = require("@utils/service-active");
const alarmsList = require("@services/alarms-list");
const logger = require("@core/logger")(module);

const getDecoderDetails = (decoder, videoProfiles, serviceStatuses) => {
    const destination = decoder.value.video?.destination;
    const connector = destination?.sdi?.connectors;
    const match = typeof connector === "string" && /^SDI_([0-9]+)([A-D])([A-D])?$/.exec(connector);
    const port = match ? `${match[1]}${match[2]}${match[3] ? `/${match[3]}` : ""}` : null;
    const videoProfileId = decoder.value.video?.profile?.id;
    const videoProfile = Array.isArray(videoProfiles)
        ? videoProfiles.find((profile) => profile?.key === videoProfileId)?.value
        : null;
    const serviceStatus = serviceStatuses?.find((status) => status.key === decoder.key)?.value;
    const inputVideo = serviceStatus?.video?.value?.input?.input?.ts?.es;
    return {
        id: decoder.key,
        label: decoder.value.label,
        enabled: decoder.value.enabled,
        slot: decoder.value.slot,
        port,
        connector,
        connectorIndex: getConnectorIndex(decoder, "destination"),
        slotPort: port && Number.isInteger(decoder.value.slot)
            ? `${decoder.value.slot} | ${port}`
            : null,
        videoProfileId,
        inputCodec: inputVideo?.valid === true && typeof inputVideo.codec === "string" ? inputVideo.codec : null,
        videoResolution: getVideoResolution(serviceStatus),
        audio: getAudioStatus(decoder.value.audios, serviceStatus),
        active: getServiceActive(decoder.value.audios, serviceStatus, "DECODER"),
        videoProfile: videoProfile ? {
            bitDepth: videoProfile.bitDepth,
            chromaSampling: videoProfile.resolution?.chromaSampling,
            _chromaSampling: getChromaSampling(videoProfile.resolution?.chromaSampling),
            latency: videoProfile.latency,
        } : null,
    };
};

module.exports = async () => {
    try {
        const [ipInputs, inputServices, decoderServices, videoProfiles, ipInterfaces, serviceStatuses, alarms] = await Promise.all([
            mongoSingle.get("mpegIpInputs"),
            mongoSingle.get("mpegDecoderInputServices"),
            mongoSingle.get("mpegDecoderServices"),
            mongoSingle.get("mpegDecodeVideoProfiles"),
            mongoSingle.get("ipInterfaces"),
            mongoSingle.get("mpegDecoderServiceStatus"),
            alarmsList(),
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
                sourceDetails.set(service.key, { ownerType, name: service.value?.name, inputId: service.key });
            }
            for (const source of Array.isArray(service?.value?.sources) ? service.value.sources : []) {
                if (typeof source?.key === "string") {
                    sourceDetails.set(source.key, { ownerType, name: source.value?.name, inputId: service.key });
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
        const inputs = ipInputs.map((input) => {
            const services = Array.isArray(inputServices)
                ? inputServices.filter((service) => service?.key === input.key)
                : [];
            const sources = services.flatMap((service) =>
                Array.isArray(service?.value?.sources) ? service.value.sources : []
            );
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
            const inputStatus = input.status;
            const addresses = paths.map((path, index) => {
                const rawBitrate = udp.single
                    ? inputStatus?.bitrates?.value?.totalFlowBitrate
                    : inputStatus?.seamlessStatus?.value?.[index === 0 ? "portA" : "portB"]?.value?.bitrate;
                const bitrate = typeof rawBitrate === "string" && rawBitrate.trim() ? Number(rawBitrate) : rawBitrate;
                return {
                    interfaceId: path?.interfaceId,
                    interfaceName: Array.isArray(ipInterfaces)
                        ? ipInterfaces.find((ipInterface) => ipInterface.key === path?.interfaceId)?.value?.name ?? null
                        : null,
                    address: path?.destination?.address,
                    port: path?.destination?.port,
                    isRtp: path?.rtp,
                    bitrate: Number.isFinite(bitrate) && bitrate >= 0 ? bitrate : null,
                };
            }).filter((path) =>
                typeof path.address === "string" && path.address.trim() &&
                Number.isInteger(path.port)
            );

            return {
                id: input.key,
                serviceNames,
                addressesKnown,
                addresses,
            };
        });

        return decoders.flatMap((decoder) => {
            const details = getDecoderDetails(decoder, videoProfiles, serviceStatuses);
            if (!details.slotPort) return [];

            const sources = decoder.value.video?.source?.ts?.sources;
            const inputIds = new Set((Array.isArray(sources) ? sources : [])
                .map((source) => sourceDetails.get(source?.value)?.inputId));
            const matchingInputs = inputs.filter((input) => inputIds.has(input.id));
            const addressesInternal = matchingInputs.length === 0 && hasInternalSource(decoder);
            const thumbnail = details.enabled === true && Number.isInteger(details.slot) && details.connectorIndex !== null
                ? {
                    slot: details.slot,
                    connectorIndex: details.connectorIndex,
                    slotPort: details.slotPort,
                }
                : null;

            return [{
                ...details,
                alarms: alarms.filter((alarm) => [
                    decoder.key,
                    ...matchingInputs.map((input) => input.id),
                    ...(Array.isArray(sources) ? sources.map((source) => source?.value) : []),
                ].some((id) => typeof id === "string" && id && id === alarm.objectId)),
                serviceNames: [...new Set([
                    ...matchingInputs.flatMap((input) => input.serviceNames),
                    ...getInternalServiceNames(decoder),
                ])],
                autoFirst: hasAutoFirstSource(decoder),
                addressesInternal,
                addressesKnown: matchingInputs.length > 0
                    ? matchingInputs.every((input) => input.addressesKnown)
                    : addressesInternal,
                addresses: matchingInputs.flatMap((input) => input.addresses),
                thumbnail,
            }];
        }).sort((a, b) => (a.label || "").localeCompare(b.label || "", "en", { sensitivity: "base" }));
    } catch (error) {
        logger.error(`Failed to list MPEG decoder services: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
