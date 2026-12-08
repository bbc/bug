const mongoSingle = require("@core/mongo-single");
const formatBitrate = require("@utils/format-bitrate");
const getVideoBitrate = require("@utils/mpegencodevideobitrate-get");
const mpegEncodeVideoProfileList = require("@services/mpegencodevideoprofile-list");
const configGet = require("@core/config-get");
const getConnectorIndex = require("@utils/connectorindex-get");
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

    // fetch video profiles
    const mpegEncodeVideoProfiles = await mpegEncodeVideoProfileList();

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

    const getChromaSampling = (value) => {
        try {
            const chars = value.split("_")[1].split("");
            return chars.join(":");
        } catch {
            return null;
        }
    };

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
    return mpegEncoderServices
            .map((es) => {
                const connectorIndex = getConnectorIndex(es);

                // apparently this is the only way to do this. Eugh.
                const inputServiceKey = `${es?.value?.slot}:${connectorIndex}`;

                // check input services
                const matchingInputService = mpegInputServices?.find((is) => is.value.name === inputServiceKey);

                // check outputs
                let outputs = [];
                if (matchingInputService && mpegIpOutputs) {
                    for (const eachService of matchingInputService.value.sources) {
                        // find any IP outputs which have been created from this DVB service
                        const matchingOutputs = mpegIpOutputs.filter((ipo) => {
                            const multiplex = ipo.value?.outputSettings?.tsWhitelistMode?.dvbMode?.source?.multiplex;
                            return (
                                Array.isArray(multiplex) &&
                                multiplex.some((entry) => entry?.service?.source === eachService.key)
                            );
                        });
                        outputs = outputs.concat(
                            matchingOutputs.filter((output) => !outputs.some((o) => o.key === output.key))
                        );
                    }
                }

                return {
                    id: es?.key,
                    label: es?.value?.label,
                    enabled: es?.value?.enabled,
                    sdiType: es?.value?.video?.source?.sdi?.sdiType.split("_")[1],
                    connector: es?.value?.video?.source?.sdi?.connectors.split("_")[1],
                    connectorIndex: connectorIndex,
                    inputServiceKey: inputServiceKey,
                    slot: es?.value?.slot,
                    slotPort: `${es?.value?.slot} / ${es?.value?.video?.source?.sdi?.connectors.split("_")[1]}`,
                    videoProfileId: es?.value?.video?.profile?.id,
                    videoProfile: filterVideoProfile(es?.value?.video?.profile?.id),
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
                    outputs: outputs
                        .filter((o) => o.value.enabled)
                        .map((o) => {
                            const udp = o.value.transportSettings?.udp;
                            if (!udp?.settings || !(udp?.output?.single || udp?.output?.cloned)) {
                                return { interfaces: [], label: o.value.label || "Output (see Appear UI)" };
                            }
                            const returnedOutput = {
                                isRtp: o.value.transportSettings.udp.settings.rtp,
                                interfaces: [],
                            };
                            if ("cloned" in o.value.transportSettings.udp.output) {
                                returnedOutput.interfaces = [
                                    {
                                        interfaceId: o.value.transportSettings.udp.output.cloned.a.interfaceId,
                                        address: o.value.transportSettings.udp.output.cloned.a.destination.address,
                                        port: o.value.transportSettings.udp.output.cloned.a.destination.port,
                                        isRtp: o.value.transportSettings.udp.settings.rtp,
                                    },
                                    {
                                        interfaceId: o.value.transportSettings.udp.output.cloned.b.interfaceId,
                                        address: o.value.transportSettings.udp.output.cloned.b.destination.address,
                                        port: o.value.transportSettings.udp.output.cloned.b.destination.port,
                                        isRtp: o.value.transportSettings.udp.settings.rtp,
                                    },
                                ];
                            } else {
                                returnedOutput.interfaces = [
                                    {
                                        interfaceId: o.value.transportSettings.udp.output.single.interfaceId,
                                        address: o.value.transportSettings.udp.output.single.destination.address,
                                        port: o.value.transportSettings.udp.output.single.destination.port,
                                    },
                                ];
                            }
                            return returnedOutput;
                        }),
                    _protected: config?.protectedServices?.includes(es?.key),
                };
            })
            .sort((a, b) => a.slotPort.localeCompare(b.slotPort, "en", { sensitivity: "base" }));
};
