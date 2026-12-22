const mongoSingle = require("@core/mongo-single");
const formatBitrate = require("@utils/format-bitrate");
const getVideoBitrate = require("@utils/mpegencodevideobitrate-get");
const mpegEncodeVideoProfileList = require("@services/mpegencodevideoprofile-list");
const configGet = require("@core/config-get");
const getConnectorIndex = require("@utils/connectorindex-get");
const ipOutputsFilter = require("@services/ipoutputs-filter");
const chassisIpInterfaces = require("@services/chassis-ipinterfaces");
const getVideoResolution = require("@utils/video-resolution");
const getChromaSampling = require("@utils/chroma-sampling-format");
const getAudioStatus = require("@utils/audio-status");
const getServiceActive = require("@utils/service-active");
const alarmsList = require("@services/alarms-list");
const localdataNotifications = require("@services/localdata-notifications");
const logger = require("@core/logger")(module);

module.exports = async () => {
    let config;
    try {
        config = await configGet();
    } catch (error) {
        logger.error(`Failed to get config for encoder service list: ${error?.stack || error?.message || error}`);
        throw error;
    }
    if (!config) {
        return null;
    }
    const alarms = await alarmsList();

    // fetch video profiles
    const mpegEncodeVideoProfiles = await mpegEncodeVideoProfileList();
    const ipInterfaces = await chassisIpInterfaces();

    // fetch ip outputs
    let mpegIpOutputs;
    try {
        mpegIpOutputs = await mongoSingle.get("mpegIpOutputs");
    } catch (error) {
        logger.error(`Failed to get IP outputs for encoder service list: ${error?.stack || error?.message || error}`);
        throw error;
    }

    // fetch ip input services
    let mpegInputServices;
    try {
        mpegInputServices = await mongoSingle.get("mpegInputServices");
    } catch (error) {
        logger.error(`Failed to get input services for encoder service list: ${error?.stack || error?.message || error}`);
        throw error;
    }

    const filterVideoProfile = (videoProfileId) => {
        const profile = mpegEncodeVideoProfiles?.find((profile) => profile.id === videoProfileId);
        if (profile) {
            const bitrate = getVideoBitrate(profile.bitrate);
            return {
                label: profile?.label,
                bitDepth: profile?.bitDepth,
                latency: profile?.latency,
                codec: profile?.codec,
                bitrate: bitrate.value,
                bitrateMode: bitrate.mode,
                bitrateProfile: {
                    codec: profile.codec,
                    latency: profile.latency,
                    cparams: profile.cparams,
                    resolution: profile.resolution,
                    gop: profile.gop,
                    bitrate: profile.bitrate,
                },
                bitrateText: `${bitrate.mode === "CVBR" ? "CVBR avg " : ""}${formatBitrate(bitrate.value)}`,
                chromaSampling: profile?.resolution?.chromaSampling,
                _chromaSampling: getChromaSampling(profile?.resolution?.chromaSampling),
                _resolution: profile._resolution,
            };
        }
        return null;
    };

    let mpegEncoderServices;
    try {
        mpegEncoderServices = await mongoSingle.get("mpegEncoderServices");
    } catch (error) {
        logger.error(`Failed to get encoder services: ${error?.stack || error?.message || error}`);
        throw error;
    }
    if (!mpegEncoderServices) {
        return mpegEncoderServices;
    }
    const pendingNotifications = await localdataNotifications(mpegEncoderServices.map((service) => service.key));
    let serviceStatuses;
    try {
        serviceStatuses = await mongoSingle.get("mpegEncoderServiceStatus");
    } catch (error) {
        logger.error(`Failed to get encoder video status: ${error?.stack || error?.message || error}`);
        throw error;
    }
    return (await Promise.all(mpegEncoderServices
        .map(async (es) => {
            const serviceStatus = serviceStatuses?.find((status) => status.key === es.key)?.value;
            const connectorIndex = getConnectorIndex(es);
            const source = es?.value?.video?.source;
            const sourceType = Object.keys(source || {}).join(", ").toUpperCase() || "Unknown";
            const connector = source?.sdi?.connectors?.split("_")[1];
            const inputServiceKey = connectorIndex === null ? null : `${es?.value?.slot}:${connectorIndex}`;

            // check input services
            const matchingInputService = inputServiceKey === null
                ? null
                : mpegInputServices?.find((is) => is.value.name === inputServiceKey);
            const sources = matchingInputService?.value?.sources;
            const outputsKnown = Array.isArray(sources) && sources.length > 0 &&
                sources.every((source) => typeof source?.key === "string" && source.key.trim()) &&
                Array.isArray(mpegIpOutputs);

            // check outputs
            const outputs = outputsKnown ? await ipOutputsFilter(sources.map((source) => source.key), mpegIpOutputs) : [];

            return {
                id: es?.key,
                label: es?.value?.label,
                enabled: es?.value?.enabled,
                sdiType: source?.sdi?.sdiType?.split("_")[1],
                connector: connector,
                connectorIndex: connectorIndex,
                inputServiceKey: inputServiceKey,
                slot: es?.value?.slot,
                port: connectorIndex === null ? sourceType : connector,
                slotPort: connectorIndex === null
                    ? `${es?.value?.slot} | ${sourceType}`
                    : `${es?.value?.slot} | ${connector}`,
                outputsKnown: outputsKnown,
                videoProfileId: es?.value?.video?.profile?.id,
                videoProfile: filterVideoProfile(es?.value?.video?.profile?.id),
                videoResolution: getVideoResolution(serviceStatus),
                audio: getAudioStatus(es?.value?.audios, serviceStatus),
                active: getServiceActive(es?.value?.audios, serviceStatus, "ENCODER"),
                audios:
                    es?.value?.audios?.map((audio) => {
                        return {
                            codec: audio?.main?.source?.embedded?.codec?.value,
                            channel: audio?.main?.source?.embedded?.channels?.channels?.[0]?.channel,
                            passthrough: audio?.main?.passthrough,
                            audioProfile: audio?.main?.profile?.id?.value,
                        };
                    }) ?? es?.value?.audios,
                serviceName: es?.value?.output?.ts?.serviceName,
                serviceProvider: es?.value?.output?.ts?.serviceProvider,
                colorProfileAvailable: !!es?.value?.color && typeof es.value.color === "object" && !Array.isArray(es.value.color),
                colorProfileId: es?.value?.color?.value?.profile?.id,
                vancs:
                    es?.value?.vancs?.map((vanc) => {
                        return vanc?.profile?.id;
                    }) ?? es?.value?.vancs,
                signalLoss: es?.value?.signalLoss,
                lock: es?.value?.lock?.source === true,
                additionalLatency: es?.value?.additionalLatency?.value,
                testGeneratorProfileId: es?.value?.testGenerator?.value?.profile?.id,
                testGeneratorEnabled: es?.value?.testGenerator?.value?.enable === true,
                alarms: alarms.filter((alarm) => [
                    es.key,
                    matchingInputService?.key,
                    ...(Array.isArray(sources) ? sources.map((source) => source?.key) : []),
                    ...outputs.map((output) => output.key),
                ].some((id) => typeof id === "string" && id && id === alarm.objectId))
                    .concat(pendingNotifications.get(es.key) ?? []),
                outputs: outputs
                    .filter((o) => o.value.enabled)
                    .map((o) => {
                        const udp = o.value.transportSettings?.udp;
                        const paths = udp?.output?.single
                            ? [udp.output.single]
                            : [udp?.output?.cloned?.a, udp?.output?.cloned?.b];
                        if (Object.keys(o.value.transportSettings || {}).length === 1 &&
                            Object.keys(udp?.output || {}).length === 1 &&
                            typeof udp?.settings?.rtp === "boolean" && paths.every((path) =>
                                path?.destination?.address != null && path?.destination?.port != null
                            )) {
                            return {
                                isRtp: udp.settings.rtp,
                                interfaces: paths.map((path) => ({
                                    interfaceId: path.interfaceId,
                                    interfaceName: ipInterfaces?.find((ipInterface) => ipInterface.id === path.interfaceId)?.name ?? null,
                                    address: path.destination.address,
                                    port: path.destination.port,
                                })),
                                key: o.key,
                            };
                        }
                        const transport = Object.keys(o.value.transportSettings || {}).join(", ").toUpperCase() || "Unknown";
                        return { interfaces: [], label: `${o.value.label || "Output"} (${transport}; see Appear UI)` };
                    }),
                _protected: config?.protectedServices?.includes(es?.key),
            };
        })))
        .sort((a, b) => a.slotPort.localeCompare(b.slotPort, "en", { sensitivity: "base" }));
};
