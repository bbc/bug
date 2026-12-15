jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));

const mongoSingle = require("@core/mongo-single");
const ipOutputsFilter = require("./ipoutputs-filter");

const output = (key, outputSettings) => ({ key, value: { outputSettings } });

describe("ipoutputs-filter", () => {
    beforeEach(() => jest.clearAllMocks());

    test("matches direct and backup input references across output mapping modes", async () => {
        const outputs = [
            output("raw", { rawMode: { source: "input-a" } }),
            output("blacklist", { tsBlacklistMode: { inputRedundancy: { backups: ["input-b"] } } }),
            output("spts", { tsWhitelistMode: { sptsMode: { source: { source: "input-c" } } } }),
            output("multiplex", {
                tsWhitelistMode: {
                    dvbMode: {
                        source: {
                            multiplex: [{ service: { source: "input-d" } }],
                        },
                    },
                },
            }),
            output("unmatched", { rawMode: { source: "other-input" } }),
        ];

        await expect(ipOutputsFilter(["input-a", "input-b", "input-c", "input-d"], outputs))
            .resolves.toEqual(outputs.slice(0, 4));
        expect(mongoSingle.get).not.toHaveBeenCalled();
    });

    test("loads outputs from storage when no list is provided", async () => {
        const outputs = [output("raw", { rawMode: { source: "input-a" } })];
        mongoSingle.get.mockResolvedValue(outputs);

        await expect(ipOutputsFilter(["input-a"])).resolves.toEqual(outputs);
        expect(mongoSingle.get).toHaveBeenCalledWith("mpegIpOutputs");
    });

    test("rejects unavailable output data", async () => {
        mongoSingle.get.mockResolvedValue(null);

        await expect(ipOutputsFilter(["input-a"])).rejects.toThrow();
    });
});
