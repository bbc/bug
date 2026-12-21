"use strict";

const mongoSingle = require("@core/mongo-single");
const formatBps = require("@core/format-bps");
const getConnectorIndex = require("@utils/connectorindex-get");
const getVideoResolution = require("@utils/video-resolution");
const getAudioStatus = require("@utils/audio-status");
const getDecoderAudioStreams = require("@utils/mpegdecoder-audio-streams");
const { getSourceDetails, getInputIds, getInputPaths, getInputBitrate } = require("@utils/mpegdecoder-inputs");
const logger = require("@core/logger")(module);

module.exports = async (panelId, serviceId) => {
    try {
        const services = await mongoSingle.get("mpegDecoderServices");
        if (!Array.isArray(services)) throw new Error("Decoder service data is unavailable");

        const service = services.find((entry) => entry?.key === serviceId && entry.value?.coderType === "DECODER");
        if (!service) return [];
        const statusBlocks = [];
        const connectorIndex = getConnectorIndex(service, "destination");
        if (Number.isInteger(service.value.slot) && connectorIndex !== null) {
            statusBlocks.push({
                image: `/container/${panelId}/thumb/${service.value.slot}/${connectorIndex}?${Date.now()}`,
            });
        }

        const [inputServices, ipInputs, serviceStatuses] = await Promise.all([
            mongoSingle.get("mpegDecoderInputServices"),
            mongoSingle.get("mpegIpInputs"),
            mongoSingle.get("mpegDecoderServiceStatus"),
        ]);
        if (!Array.isArray(inputServices) || !Array.isArray(ipInputs)) {
            throw new Error("Decoder input data is unavailable");
        }
        const sourceDetails = getSourceDetails(inputServices);
        const inputIds = getInputIds(service, sourceDetails);
        const matchingInputs = ipInputs.filter((input) => inputIds.has(input?.key));
        for (const input of matchingInputs) {
            const { paths, addressesKnown } = getInputPaths(input);
            statusBlocks.push({
                label: "Input",
                state: addressesKnown && service.value.enabled && input.value.enabled ? "success" : "inactive",
                items: addressesKnown
                    ? [
                        ...(paths.length === 1 && typeof paths[0].rtp === "boolean"
                            ? [paths[0].rtp ? "RTP" : "UDP"]
                            : []),
                        ...paths.flatMap((path) => [path.destination.address, path.destination.port]),
                    ]
                    : ["Unavailable", "See Appear UI"],
            });
        }
        if (matchingInputs.length === 0) {
            const sources = service.value.video?.source?.ts?.sources;
            const internal =
                Array.isArray(sources) &&
                sources.some(
                    (source) => sourceDetails.get(source?.value)?.ownerType === "Flow::FlowSource::CoderOutput::"
                );
            statusBlocks.push({
                label: "Input",
                state: internal && service.value.enabled ? "success" : "inactive",
                items: internal ? ["Internal"] : ["Unavailable", "See Appear UI"],
            });
        }
        for (const input of matchingInputs) {
            const { paths, addressesKnown } = getInputPaths(input);
            for (let index = 0; index < Math.max(paths.length, 1); index++) {
                const bitrate = addressesKnown ? getInputBitrate(input, index) : null;
                const formatted =
                    bitrate === null
                        ? null
                        : bitrate < 1
                            ? { value: bitrate, label: "b/s" }
                            : formatBps(bitrate, 1, true);
                statusBlocks.push({
                    label: paths.length === 2 ? `IP Bitrate ${index === 0 ? "A" : "B"}` : "IP Bitrate",
                    state: formatted && service.value.enabled && input.value.enabled ? "success" : "inactive",
                    items: formatted
                        ? [formatted.value, `\u00A0\u00A0\u00A0${formatted.label}\u00A0\u00A0\u00A0`]
                        : ["Unavailable"],
                });
            }
        }
        if (matchingInputs.length === 0) {
            statusBlocks.push({ label: "IP Bitrate", state: "inactive", items: ["Unavailable"] });
        }
        const serviceStatus = Array.isArray(serviceStatuses)
            ? serviceStatuses.find((status) => status?.key === serviceId)?.value
            : null;
        const { inputParts, output: outputFormat } = getVideoResolution(serviceStatus);
        statusBlocks.push({
            label: "Video",
            state: service.value.enabled && inputParts ? "success" : "inactive",
            items: inputParts || ["Unavailable"],
        });
        const audio = getAudioStatus(service.value.audios, serviceStatus);
        const streams = getDecoderAudioStreams(service.value.audios, serviceStatus);
        const streamsKnown = streams.incoming != null && streams.consumed != null;
        statusBlocks.push({
            label: "Audio",
            state:
                !service.value.enabled || audio?.running == null
                    ? "inactive"
                    : audio.running !== audio.configured
                        ? "warning"
                        : !streamsKnown
                            ? "inactive"
                            : "success",
            items: audio
                ? [
                    streamsKnown ? `${streams.incoming}/${streams.consumed}` : "Unavailable",
                    "IN / USED",
                ]
                : ["Unavailable"],
        });
        const destination = service.value.video?.destination;
        const outputValid = destination?.sdi && serviceStatus?.video?.value?.output?.output?.raw?.valid === true;
        const destinationType = Object.keys(destination || {}).join(", ").toUpperCase() || "Unknown";
        statusBlocks.push({
            label: "Output",
            state: service.value.enabled && outputValid ? "success" : "inactive",
            items: outputValid ? ["SDI", outputFormat || "Unknown"] : [destinationType, "Status unknown"],
        });
        return statusBlocks;
    } catch (error) {
        logger.error(
            `Failed to get status for decoder service ${serviceId}: ${error?.stack || error?.message || error}`
        );
        throw error;
    }
};
