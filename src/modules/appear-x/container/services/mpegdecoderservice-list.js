"use strict";

const mongoSingle = require("@core/mongo-single");
const configGet = require("@core/config-get");
const getConnectorIndex = require("@utils/connectorindex-get");
const getVideoResolution = require("@utils/video-resolution");
const getChromaSampling = require("@utils/chroma-sampling-format");
const getAudioStatus = require("@utils/audio-status");
const getIncomingAudioStreams = require("@utils/mpegdecoder-audio-streams");
const getServiceActive = require("@utils/service-active");
const { getSourceDetails, getInputIds, getInputPaths, getInputBitrate } = require("@utils/mpegdecoder-inputs");
const alarmsList = require("@services/alarms-list");
const localdataNotifications = require("@services/localdata-notifications");
const logger = require("@core/logger")(module);

const getDetectedColor = (video) => {
    if (video?.valid !== true) return null;
    const bitDepth = video.bitDepth?.value ?? video.bitDepth;
    const chroma = video.chroma?.value ?? video.chroma;
    const depth = Number.isInteger(bitDepth) && bitDepth > 0 ? `${bitDepth} bit` : null;
    const sampling = Number.isInteger(chroma) ? getChromaSampling(String(chroma)) : null;
    return depth || sampling ? `${depth || "Unavailable"} • ${sampling || "Unavailable"}` : null;
};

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
    const input = serviceStatus?.video?.value?.input?.input;
    const inputVideo = input?.ts?.es;
    const audio = getAudioStatus(decoder.value.audios, serviceStatus);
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
        colorProfileId: decoder.value.color?.value?.profile?.id ?? null,
        inputCodec: inputVideo?.valid === true && typeof inputVideo.codec === "string" ? inputVideo.codec : null,
        videoResolution: getVideoResolution(serviceStatus),
        videoColor: getDetectedColor(input?.raw ?? inputVideo),
        audio: audio && {
            ...audio,
            incoming: getIncomingAudioStreams(serviceStatus),
            entries: decoder.value.audios.length,
        },
        active: getServiceActive(decoder.value.audios, serviceStatus, "DECODER"),
        videoProfile: videoProfile ? {
            label: videoProfile.label,
            bitDepth: videoProfile.bitDepth,
            chromaSampling: videoProfile.resolution?.chromaSampling,
            _chromaSampling: getChromaSampling(videoProfile.resolution?.chromaSampling),
            latency: videoProfile.latency,
            canSetLatency: videoProfile.profileType === "DECODER" &&
                ["NORMAL", "LOW", "ULL"].includes(videoProfile.latency) &&
                typeof videoProfileId === "string" && !!videoProfileId.trim() &&
                (!decoder.value.video?.profile?.cpy ||
                    (typeof decoder.value.video.profile.cpy === "object" &&
                        !Array.isArray(decoder.value.video.profile.cpy) &&
                        Object.keys(decoder.value.video.profile.cpy).length === 0)),
        } : null,
    };
};

module.exports = async () => {
    try {
        const [ipInputs, inputServices, decoderServices, videoProfiles, ipInterfaces, serviceStatuses, alarms, config] = await Promise.all([
            mongoSingle.get("mpegIpInputs"),
            mongoSingle.get("mpegDecoderInputServices"),
            mongoSingle.get("mpegDecoderServices"),
            mongoSingle.get("mpegDecodeVideoProfiles"),
            mongoSingle.get("ipInterfaces"),
            mongoSingle.get("mpegDecoderServiceStatus"),
            alarmsList(),
            configGet(),
        ]);
        if (!config) throw new Error("Device configuration is unavailable");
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
        const pendingNotifications = await localdataNotifications(decoders.map((service) => service.key));
        const sourceDetails = getSourceDetails(Array.isArray(inputServices) ? inputServices : []);
        const hasInternalSource = (decoder) => {
            const sources = decoder.value.video?.source?.ts?.sources;
            return Array.isArray(sources) && sources.some((source) =>
                sourceDetails.get(source?.value)?.ownerType === "Flow::FlowSource::CoderOutput::"
            );
        };
        const getSelectedSources = (decoder) => {
            const sources = decoder.value.video?.source?.ts?.sources;
            return (Array.isArray(sources) ? sources : [])
                .map((source) => sourceDetails.get(source?.value))
                .filter(Boolean)
                .map((source) => ({
                    name: typeof source.name === "string" ? source.name.trim() : "",
                    parentName: typeof source.parentName === "string" ? source.parentName.trim() : "",
                }))
                .filter((source) => source.name || source.parentName)
                .filter((source, index, all) => all.findIndex((entry) =>
                    entry.name === source.name && entry.parentName === source.parentName
                ) === index);
        };
        const hasAutoFirstSource = (decoder) => {
            const sources = decoder.value.video?.source?.ts?.sources;
            return Array.isArray(sources) && sources.some((source) =>
                sourceDetails.get(source?.value)?.name === "Auto First Service"
            );
        };
        const inputs = ipInputs.map((input) => {
            const { paths, addressesKnown } = getInputPaths(input);
            const addresses = paths.map((path, index) => {
                return {
                    interfaceId: path?.interfaceId,
                    interfaceName: Array.isArray(ipInterfaces)
                        ? ipInterfaces.find((ipInterface) => ipInterface.key === path?.interfaceId)?.value?.name ?? null
                        : null,
                    address: path?.destination?.address,
                    port: path?.destination?.port,
                    isRtp: path?.rtp,
                    bitrate: getInputBitrate(input, index),
                };
            }).filter((path) =>
                typeof path.address === "string" && path.address.trim() &&
                Number.isInteger(path.port)
            );

            return {
                id: input.key,
                addressesKnown,
                addresses,
            };
        });

        return decoders.flatMap((decoder) => {
            const details = getDecoderDetails(decoder, videoProfiles, serviceStatuses);
            if (!details.slotPort) return [];

            const sources = decoder.value.video?.source?.ts?.sources;
            const inputIds = getInputIds(decoder, sourceDetails);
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
                _protected: config.protectedServices?.includes(decoder.key) ?? false,
                alarms: alarms.filter((alarm) => [
                    decoder.key,
                    ...matchingInputs.map((input) => input.id),
                    ...(Array.isArray(sources) ? sources.map((source) => source?.value) : []),
                ].some((id) => typeof id === "string" && id && id === alarm.objectId))
                    .concat(pendingNotifications.get(decoder.key) ?? []),
                sources: getSelectedSources(decoder),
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
