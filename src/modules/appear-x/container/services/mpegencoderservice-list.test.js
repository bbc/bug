jest.mock("@core/config-get", () => jest.fn());
jest.mock("@core/logger", () => () => ({
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
}));
jest.mock("@core/mongo-single", () => ({
    get: jest.fn(),
}));
jest.mock("@services/mpegencodevideoprofile-list", () => jest.fn());
jest.mock("@services/localdata-notifications", () => async () => new Map());

const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const videoProfileList = require("@services/mpegencodevideoprofile-list");
const listEncoderServices = require("./mpegencoderservice-list");

const services = [
    {
        key: "encoder-2",
        value: {
            label: "Second encoder",
            enabled: true,
            slot: "2",
            video: {
                source: { sdi: { connectors: "SDI_1A", sdiType: "SDI_3G" } },
                profile: { id: "cbr-profile" },
            },
            audios: [
                {
                    main: {
                        source: {
                            embedded: {
                                codec: { value: "PCM" },
                                channels: { channels: [{ channel: "1-2" }] },
                            },
                        },
                        passthrough: true,
                        profile: { id: { value: "audio-profile" } },
                    },
                },
            ],
            output: { ts: { serviceName: "Program 2", serviceProvider: "Provider" } },
            color: { value: { profile: { id: "color-profile" } } },
            vancs: [{ profile: { id: "vanc-profile" } }],
            signalLoss: { action: "BLACK" },
            lock: { source: true },
            additionalLatency: { value: 10 },
            testGenerator: { value: { profile: { id: "generator-profile" }, enable: true } },
        },
    },
    {
        key: "encoder-1",
        value: {
            slot: "1",
            video: {
                source: { sdi: { connectors: "SDI_1B", sdiType: "SDI_3G" } },
                profile: { id: "cvbr-profile" },
            },
        },
    },
    {
        key: "encoder-unknown",
        value: {
            slot: "3",
            video: { source: { ip: {} } },
        },
    },
];

const makeOutput = (key, source, enabled, transportSettings, label) => ({
    key,
    value: {
        enabled,
        label,
        outputSettings: { rawMode: { source } },
        transportSettings,
    },
});

const ipOutputs = [
    makeOutput("single-output", "source-2", true, {
        udp: {
            settings: { rtp: true },
            output: {
                single: {
                    interfaceId: "interface-a",
                    destination: { address: "239.1.1.1", port: 5000 },
                },
            },
        },
    }),
    makeOutput("unsupported-output", "source-2", true, { srtp: {} }, "Protected output"),
    makeOutput("disabled-output", "source-2", false, {
        udp: { settings: { rtp: false }, output: {} },
    }),
    makeOutput("cloned-output", "source-1", true, {
        udp: {
            settings: { rtp: false },
            output: {
                cloned: {
                    a: {
                        interfaceId: "interface-a",
                        destination: { address: "239.1.1.2", port: 5001 },
                    },
                    b: {
                        interfaceId: "interface-b",
                        destination: { address: "239.1.1.3", port: 5002 },
                    },
                },
            },
        },
    }),
    makeOutput("unmatched-output", "other-source", true, {
        udp: { settings: { rtp: true }, output: {} },
    }),
];

const videoProfiles = [
    {
        id: "cbr-profile",
        label: "CBR profile",
        bitDepth: 10,
        latency: "LOW",
        codec: "H264",
        bitrate: { cbr: 12000000 },
        cparams: { gop: 50 },
        resolution: { chromaSampling: "YCBCR_420" },
        gop: { size: 50 },
        _resolution: "1920x1080p50",
    },
    {
        id: "cvbr-profile",
        label: "CVBR profile",
        bitDepth: 8,
        latency: "NORMAL",
        codec: "H265",
        bitrate: { cvbr: { averageBitrate: 8000000 } },
        resolution: { chromaSampling: "YCBCR_422" },
        _resolution: "1280x720p50",
    },
];

describe("mpegencoderservice-list", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        configGet.mockResolvedValue({ protectedServices: ["encoder-2"] });
        videoProfileList.mockResolvedValue(videoProfiles);
        mongoSingle.get.mockImplementation(async (name) => {
            const collections = {
                mpegIpOutputs: ipOutputs,
                mpegInputServices: [
                    { value: { name: "2:0", sources: [{ key: "source-2" }] } },
                    { value: { name: "1:1", sources: [{ key: "source-1" }] } },
                ],
                mpegEncoderServices: services,
                ipInterfaces: [
                    { key: "interface-a", value: { name: "D3", ipv4: {} } },
                    { key: "interface-b", value: { name: "D4", ipv4: {} } },
                ],
            };
            return collections[name];
        });
    });

    test("returns null without querying service data when configuration is absent", async () => {
        configGet.mockResolvedValue(null);

        await expect(listEncoderServices()).resolves.toBeNull();
        expect(videoProfileList).not.toHaveBeenCalled();
        expect(mongoSingle.get).not.toHaveBeenCalled();
    });

    test("maps profiles and related service data, filters outputs, and sorts by slot/port", async () => {
        const result = await listEncoderServices();

        expect(result.map(({ id, slotPort }) => [id, slotPort])).toEqual([
            ["encoder-1", "1 | 1B"],
            ["encoder-2", "2 | 1A"],
            ["encoder-unknown", "3 | IP"],
        ]);
        expect(result[0]).toMatchObject({
            connectorIndex: 1,
            inputServiceKey: "1:1",
            outputsKnown: true,
            videoProfile: {
                label: "CVBR profile",
                bitrate: 8000000,
                bitrateMode: "CVBR",
                bitrateText: "CVBR avg 8M",
                _chromaSampling: "4:2:2",
                _resolution: "1280x720p50",
            },
            outputs: [
                {
                    key: "cloned-output",
                    isRtp: false,
                    interfaces: [
                        { interfaceId: "interface-a", interfaceName: "D3", address: "239.1.1.2", port: 5001 },
                        { interfaceId: "interface-b", interfaceName: "D4", address: "239.1.1.3", port: 5002 },
                    ],
                },
            ],
        });
        expect(result[1]).toMatchObject({
            id: "encoder-2",
            label: "Second encoder",
            enabled: true,
            sdiType: "3G",
            connectorIndex: 0,
            inputServiceKey: "2:0",
            outputsKnown: true,
            videoProfileId: "cbr-profile",
            videoProfile: {
                bitrate: 12000000,
                bitrateMode: "CBR",
                bitrateText: "12M",
                bitrateProfile: {
                    codec: "H264",
                    bitrate: { cbr: 12000000 },
                },
            },
            audios: [{ codec: "PCM", channel: "1-2", passthrough: true, audioProfile: "audio-profile" }],
            serviceName: "Program 2",
            serviceProvider: "Provider",
            colorProfileId: "color-profile",
            vancs: ["vanc-profile"],
            signalLoss: { action: "BLACK" },
            lock: true,
            additionalLatency: 10,
            testGeneratorProfileId: "generator-profile",
            testGeneratorEnabled: true,
            _protected: true,
            outputs: [
                {
                    key: "single-output",
                    isRtp: true,
                    interfaces: [{ interfaceId: "interface-a", interfaceName: "D3", address: "239.1.1.1", port: 5000 }],
                },
                { interfaces: [], label: "Protected output (SRTP; see Appear UI)" },
            ],
        });
        expect(result[2]).toMatchObject({
            connectorIndex: null,
            inputServiceKey: null,
            outputsKnown: false,
            outputs: [],
        });
    });

    test("propagates configuration errors", async () => {
        const error = new Error("configuration unavailable");
        configGet.mockRejectedValue(error);

        await expect(listEncoderServices()).rejects.toBe(error);
    });
});
