jest.mock("@core/logger", () => () => ({ error: jest.fn(), info: jest.fn(), warning: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock("@utils/mpegencodevideoprofile-update", () => jest.fn());

const mongoSingle = require("@core/mongo-single");
const updateVideoProfile = require("@utils/mpegencodevideoprofile-update");
const setBitrate = require("./mpegencodevideoprofile-setbitrate");
const setColor = require("./mpegencodevideoprofile-setcolor");
const setLatency = require("./mpegencodevideoprofile-setlatency");

const makeProfile = (bitrate = { cbr: 20000000 }) => ({
    key: "video-1",
    value: {
        codec: "AVC",
        latency: "NORMAL",
        bitDepth: 8,
        resolution: {
            vertical: "V_1080",
            horizontal: "H_1920",
            fps: "FPS_50",
            scan: "PROGRESSIVE",
            chromaSampling: "CS_420",
        },
        cparams: { avc: { profile: "HIGH" } },
        gop: { structure: "IPB" },
        bitrate,
    },
});

describe("video profile mutation services", () => {
    let profiles;

    beforeEach(() => {
        jest.clearAllMocks();
        profiles = [makeProfile()];
        mongoSingle.get.mockResolvedValue(profiles);
        mongoSingle.set.mockResolvedValue(true);
        updateVideoProfile.mockResolvedValue(true);
    });

    test("updates CBR bitrate on a cloned profile and persists it", async () => {
        await expect(setBitrate("video-1", "25000000")).resolves.toBe(true);

        expect(updateVideoProfile).toHaveBeenCalledWith({
            ...profiles[0],
            value: { ...profiles[0].value, bitrate: { cbr: 25000000 } },
        });
        expect(profiles[0].value.bitrate).toEqual({ cbr: 20000000 });
        expect(mongoSingle.set).toHaveBeenCalledWith("mpegEncodeVideoProfiles", expect.any(Array), 60);
    });

    test("rejects CVBR and invalid CBR bitrate values without device writes", async () => {
        profiles = [makeProfile({ cvbr: { averageBitrate: 20000000 } })];
        mongoSingle.get.mockResolvedValue(profiles);
        await expect(setBitrate("video-1", 25000000)).rejects.toThrow("Only CBR bitrate can be changed");

        profiles = [makeProfile()];
        mongoSingle.get.mockResolvedValue(profiles);
        await expect(setBitrate("video-1", "not-a-number")).rejects.toThrow("Bitrate must be a positive integer");
        expect(updateVideoProfile).not.toHaveBeenCalled();
    });

    test("updates color sampling and matching AVC profile parameters", async () => {
        await expect(setColor("video-1", "10", "CS_422")).resolves.toBe(true);

        expect(profiles[0].value).toMatchObject({
            bitDepth: 10,
            resolution: { chromaSampling: "CS_422" },
            cparams: { avc: { profile: "HIGH42210" } },
        });
        expect(updateVideoProfile).toHaveBeenCalledWith(profiles[0]);
    });

    test("updates latency and GOP parameters on a cloned profile", async () => {
        await expect(setLatency("video-1", "LOW")).resolves.toBe(true);

        expect(updateVideoProfile).toHaveBeenCalledWith({
            ...profiles[0],
            value: {
                ...profiles[0].value,
                latency: "LOW",
                gop: { structure: "IP", maxBframes: 0, size: 64, ldb: false, hierarchical: false },
            },
        });
        expect(profiles[0].value.latency).toBe("NORMAL");
        expect(mongoSingle.set).toHaveBeenCalledWith("mpegEncodeVideoProfiles", expect.any(Array), 60);
    });
});
