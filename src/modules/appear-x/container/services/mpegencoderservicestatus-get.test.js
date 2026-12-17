jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));
jest.mock("@services/mpegencoderservice-get", () => jest.fn());
jest.mock("@utils/connectorindex-get", () => jest.fn());
jest.mock("@utils/mpegencodevideobitrate-get", () => jest.fn());
jest.mock("@core/format-bps", () => jest.fn());

const mongoSingle = require("@core/mongo-single");
const getEncoderService = require("@services/mpegencoderservice-get");
const getConnectorIndex = require("@utils/connectorindex-get");
const getVideoBitrate = require("@utils/mpegencodevideobitrate-get");
const formatBps = require("@core/format-bps");
const getEncoderServiceStatus = require("./mpegencoderservicestatus-get");

describe("mpegencoderservicestatus-get", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        getConnectorIndex.mockReturnValue(0);
        getVideoBitrate.mockReturnValue({ mode: "CBR", value: 12000000 });
        formatBps.mockReturnValue({ value: 12, label: "Mb/s" });
        mongoSingle.get.mockResolvedValue([
            {
                key: "encoder-1",
                value: { sdi: [{ value: { videoLockInput: true, videoMode: "SDI_1080P50" } }] },
            },
        ]);
        getEncoderService.mockResolvedValue({
            encoderService: {
                value: {
                    enabled: true,
                    slot: "2",
                    video: { source: { sdi: { connectors: "SDI_1A" } } },
                    audios: [{}],
                },
            },
            videoProfile: {
                value: {
                    resolution: { vertical: "V_1080", scan: "PROGRESSIVE", fps: "FPS_50" },
                    bitrate: { cbr: 12000000 },
                },
            },
            outputsKnown: true,
            outputs: [
                {
                    key: "udp-output",
                    value: {
                        enabled: true,
                        transportSettings: {
                            udp: {
                                settings: { rtp: true },
                                output: {
                                    single: { destination: { address: "239.1.1.1", port: 5000 } },
                                },
                            },
                        },
                    },
                },
                { value: { label: "Unsupported", transportSettings: { srtp: {} } } },
            ],
        });
    });

    test("builds input, format, bitrate, audio, and output status blocks", async () => {
        const result = await getEncoderServiceStatus("panel-1", "encoder-1");

        expect(result).toHaveLength(7);
        expect(result[0].image).toMatch(/^\/container\/panel-1\/thumb\/2\/0\?\d+$/);
        expect(result).toEqual(expect.arrayContaining([
            expect.objectContaining({ label: "Input", state: "success", items: ["SDI", "1080p50"] }),
            expect.objectContaining({ label: "Format", state: "success", items: ["1080p50"] }),
            expect.objectContaining({
                label: "Video",
                state: "success",
                items: [12, "\u00a0\u00a0\u00a0Mb/s\u00a0\u00a0\u00a0"],
            }),
            expect.objectContaining({ label: "Audio", state: "warning", items: ["0/1", "CHANNELS"] }),
            expect.objectContaining({ label: "Output", state: "success", items: ["RTP", "239.1.1.1", 5000] }),
            expect.objectContaining({ label: "Output", state: "inactive", items: ["Unsupported", "SRTP", "See Appear UI"] }),
        ]));
        expect(getEncoderService).toHaveBeenCalledWith("encoder-1", false);
        expect(mongoSingle.get).toHaveBeenCalledWith("mpegEncoderServiceStatus");
    });

    test("returns an empty list when the encoder service is missing", async () => {
        getEncoderService.mockResolvedValue(null);

        await expect(getEncoderServiceStatus("panel-1", "missing")).resolves.toEqual([]);
    });
});
