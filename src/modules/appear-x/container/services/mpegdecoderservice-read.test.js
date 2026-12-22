jest.mock("@core/config-get", () => jest.fn());
jest.mock("@core/logger", () => () => ({ debug: jest.fn(), error: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));
jest.mock("@services/localdata-notifications", () => async () => new Map());

const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const list = require("./mpegdecoderservice-list");
const getStatus = require("./mpegdecoderservicestatus-get");

describe("decoder list and status services", () => {
    let cache;

    beforeEach(() => {
        configGet.mockResolvedValue({ ignoredAlarms: ["suppressed"], protectedServices: ["decoder-1"] });
        const path = (address, port) => ({ interfaceId: "d1", destination: { address, port }, rtp: true });
        cache = {
            mpegDecoderServices: [{
                key: "decoder-1",
                value: {
                    coderType: "DECODER", label: "Decoder", enabled: true, slot: 2, audios: [],
                    video: {
                        source: { ts: { sources: [{ key: "MAIN", value: "auto-1" }] } },
                        destination: { sdi: { connectors: "SDI_1AC" } },
                        profile: { id: "normal", cpy: {} },
                    },
                },
            }],
            mpegDecoderInputServices: [{
                key: "ip-1",
                value: {
                    nodeType: "Flow::FlowSource::IpInputProxy::",
                    name: "Contribution",
                    sources: [{ key: "auto-1", value: { name: "Auto First Service", isPresent: true } }],
                },
            }],
            mpegIpInputs: [{
                key: "ip-1",
                value: {
                    enabled: true,
                    transportSettings: { udp: { input: { seamless: {
                        a: path("239.1.2.3", 5000), b: path("239.1.2.4", 5001),
                    } } } },
                },
                status: { seamlessStatus: { value: {
                    portA: { value: { bitrate: "1000000" } }, portB: { value: { bitrate: 0 } },
                } } },
            }],
            ipInterfaces: [{ key: "d1", value: { name: "D1" } }],
            mpegDecodeVideoProfiles: [{ key: "normal", value: { profileType: "DECODER", latency: "NORMAL" } }],
            alarms: [
                { objectId: "ip-1", name: "Input", message: "Loss of packets" },
                { objectId: "auto-1", name: "SUPPRESSED", message: "Source alarm" },
                { objectId: "decoder-1", name: "Decoder", message: "Suppressed decoder alarm" },
                { objectId: "other-input", name: "Input", message: "Unrelated alarm" },
            ],
        };
        mongoSingle.get.mockImplementation(async (key) => cache[key]);
    });

    test("joins protected decoders with their input paths, relevant alarms and thumbnail", async () => {
        await expect(list()).resolves.toMatchObject([{
            id: "decoder-1",
            _protected: true,
            autoFirst: true,
            addressesInternal: false,
            addressesKnown: true,
            sources: [{ name: "Auto First Service", parentName: "Contribution" }],
            alarms: [cache.alarms[0]],
            addresses: [
                { interfaceName: "D1", address: "239.1.2.3", port: 5000, bitrate: 1000000 },
                { interfaceName: "D1", address: "239.1.2.4", port: 5001, bitrate: 0 },
            ],
            thumbnail: { slot: 2, connectorIndex: 0, slotPort: "2 | 1A/C" },
            videoProfile: { canSetLatency: true },
        }]);
    });

    test("reports both seamless paths and preserves a known zero bitrate", async () => {
        const result = await getStatus("panel-1", "decoder-1");

        expect(result).toEqual(expect.arrayContaining([
            { image: expect.stringMatching(/^\/container\/panel-1\/thumb\/2\/0\?\d+$/) },
            { label: "Input", state: "success", items: ["239.1.2.3", 5000, "239.1.2.4", 5001] },
            { label: "IP Bitrate A", state: "success", items: [976.6, expect.stringContaining("Kb/s")] },
            { label: "IP Bitrate B", state: "success", items: [0, expect.stringContaining("b/s")] },
        ]));
    });

    test("distinguishes an unavailable input cache from known but unsupported paths", async () => {
        cache.mpegIpInputs[0].value.transportSettings = { srt: {} };
        await expect(getStatus("panel-1", "decoder-1")).resolves.toContainEqual({
            label: "Input", state: "inactive", items: ["Unavailable", "See Appear UI"],
        });

        delete cache.mpegIpInputs;
        await expect(list()).rejects.toThrow("IP input data is unavailable");
        await expect(getStatus("panel-1", "decoder-1")).rejects.toThrow("Decoder input data is unavailable");
    });
});
