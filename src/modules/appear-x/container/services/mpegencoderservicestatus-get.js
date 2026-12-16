const mongoSingle = require("@core/mongo-single");
const formatBps = require("@core/format-bps");
const mpegEncoderServiceGet = require("@services/mpegencoderservice-get");
const getConnectorIndex = require("@utils/connectorindex-get");
const getVideoBitrate = require("@utils/mpegencodevideobitrate-get");
const getAudioStatus = require("@utils/audio-status");
const logger = require("@core/logger")(module);

module.exports = async (panelId, serviceId) => {
    const statusBlocks = [];

    const sdiVideoModes = {
        SDI_OFF: "Off",
        SDI_480I: "480i50",
        SDI_480P: "480p25",
        SDI_576I: "576i50",
        SDI_576P: "576p25",
        SDI_720P24: "720p24",
        SDI_720P24_1001: "720p23",
        SDI_720P25: "720p25",
        SDI_720P30: "720p30",
        SDI_720P30_1001: "720p29",
        SDI_720P50: "720p50",
        SDI_720P60: "720p60",
        SDI_720P60_1001: "720p59",
        SDI_1080P24: "1080p24",
        SDI_1080P24_1001: "1080p23",
        SDI_1080P25: "1080p25",
        SDI_1080P30: "1080p30",
        SDI_1080P30_1001: "1080p29",
        SDI_1080I50: "1080i50",
        SDI_1080I60: "1080i60",
        SDI_1080I60_1001: "1080i59",
        SDI_1080P50: "1080p50",
        SDI_1080P60: "1080p60",
        SDI_1080P60_1001: "1080p59",
        SDI_2160P50: "2160p50",
        SDI_2160P60: "2160p60",
        SDI_2160P60_1001: "2160p59",
        ANY: "Any",
    };

    // get most of the things we need with this:
    const mpegEncoderService = await mpegEncoderServiceGet(serviceId, false);

    // then we just need the service status
    let serviceStatuses;
    try {
        serviceStatuses = await mongoSingle.get("mpegEncoderServiceStatus");
    } catch (error) {
        logger.error(`Failed to get status for encoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
    const serviceStatus = serviceStatuses?.find((s) => s.key === serviceId);

    if (!mpegEncoderService) {
        return [];
    }

    const serviceEnabled = mpegEncoderService?.encoderService.value?.enabled;

    const getResolution = () => {
        return [
            mpegEncoderService.videoProfile.value.resolution.vertical.split("_")[1],
            mpegEncoderService.videoProfile.value.resolution.scan === "INTERLACED" ? "i" : "p",
            mpegEncoderService.videoProfile.value.resolution.fps.split("_")[1],
        ].join("");
    };

    const connectorIndex = getConnectorIndex(mpegEncoderService?.encoderService);
    if (connectorIndex !== null) {
        statusBlocks.push({
            image: `/container/${panelId}/thumb/${mpegEncoderService?.encoderService?.value?.slot
                }/${connectorIndex}?${Date.now()}`,
        });
    }

    const source = mpegEncoderService.encoderService.value.video?.source;
    const sdiStatus = source?.sdi && serviceStatus?.value?.sdi?.[0]?.value;
    const sourceType = Object.keys(source || {}).join(", ").toUpperCase() || "Unknown";
    statusBlocks.push({
        label: "Input",
        state: sdiStatus?.videoLockInput ? "success" : "inactive",
        items: sdiStatus ? ["SDI", sdiVideoModes[sdiStatus.videoMode] || "Unknown"] : [sourceType, "Status unknown"],
    });

    // encode format
    statusBlocks.push({
        label: "Format",
        state: serviceEnabled ? "success" : "inactive",
        items: [getResolution()],
    });

    // bit rate
    const bitrate = getVideoBitrate(mpegEncoderService.videoProfile?.value.bitrate);
    const videoBitrate = formatBps((bitrate.value / 1000000) * 1048576, 1, true);
    statusBlocks.push({
        label: "Video",
        state: serviceEnabled ? "success" : "inactive",
        items: [videoBitrate?.value, `\u00A0\u00A0\u00A0${videoBitrate?.label}${bitrate.mode === "CVBR" ? " avg" : ""}\u00A0\u00A0\u00A0`],
    });

    // audio channels
    const audio = getAudioStatus(mpegEncoderService.encoderService.value.audios, serviceStatus?.value);
    statusBlocks.push({
        label: "Audio",
        state: !serviceEnabled || audio?.running == null
            ? "inactive"
            : audio.configured > audio.running ? "warning" : "success",
        items: audio
            ? [`${audio.running ?? "Unavailable"}/${audio.configured}`, "CHANNELS"]
            : ["Unavailable"],
    });

    for (const eachOutput of mpegEncoderService.outputs) {
        const udp = eachOutput.value.transportSettings?.udp;
        const paths = udp?.output?.single ? [udp.output.single] : [udp?.output?.cloned?.a, udp?.output?.cloned?.b];
        if (Object.keys(eachOutput.value.transportSettings || {}).length !== 1 ||
            Object.keys(udp?.output || {}).length !== 1 ||
            typeof udp?.settings?.rtp !== "boolean" || paths.some((path) =>
            path?.destination?.address == null || path?.destination?.port == null
        )) {
            const transport = Object.keys(eachOutput.value.transportSettings || {}).join(", ").toUpperCase() || "Unknown";
            statusBlocks.push({
                label: "Output",
                state: "inactive",
                items: [eachOutput.value.label || "Output", transport, "See Appear UI"],
            });
            continue;
        }
        statusBlocks.push({
            label: "Output",
            state: serviceEnabled && eachOutput.value.enabled ? "success" : "inactive",
            items: [
                ...(paths.length === 1 ? [udp.settings.rtp ? "RTP" : "UDP"] : []),
                ...paths.flatMap((path) => [path.destination.address, path.destination.port]),
            ],
        });
    }
    if (mpegEncoderService.outputsKnown === false) {
        statusBlocks.push({ label: "Output", state: "inactive", items: ["Unavailable", "See Appear UI"] });
    } else if (mpegEncoderService.outputsKnown && mpegEncoderService.outputs.length === 0) {
        statusBlocks.push({ label: "Output", state: "inactive", items: ["No matching outputs", "See Appear UI"] });
    }
    return statusBlocks;
};
