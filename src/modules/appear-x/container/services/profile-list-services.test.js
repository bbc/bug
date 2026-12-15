jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));

const mongoSingle = require("@core/mongo-single");
const audioProfileList = require("./mpegencodeaudioprofile-list");
const colorProfileList = require("./mpegencodecolorprofile-list");
const videoProfileList = require("./mpegencodevideoprofile-list");

describe("encoder profile list services", () => {
    beforeEach(() => jest.clearAllMocks());

    test.each([
        ["audio", audioProfileList, "mpegEncodeAudioProfiles"],
        ["color", colorProfileList, "mpegEncodeColorProfiles"],
    ])("maps and sorts %s profiles by label", async (_name, listProfiles, collectionName) => {
        mongoSingle.get.mockResolvedValue([
            { key: "z", value: { label: "Zulu", codec: "PCM" } },
            { key: "a", value: { label: "alpha", codec: "PCM" } },
        ]);

        await expect(listProfiles()).resolves.toEqual([
            { id: "a", label: "alpha", codec: "PCM" },
            { id: "z", label: "Zulu", codec: "PCM" },
        ]);
        expect(mongoSingle.get).toHaveBeenCalledWith(collectionName);
    });

    test("formats video resolutions including scan type", async () => {
        mongoSingle.get.mockResolvedValue([
            {
                key: "interlaced",
                value: {
                    label: "Interlaced",
                    resolution: {
                        horizontal: "H_1920",
                        vertical: "V_1080",
                        scan: "INTERLACED",
                        fps: "FPS_25",
                    },
                },
            },
            {
                key: "progressive",
                value: {
                    label: "Progressive",
                    resolution: {
                        horizontal: "H_1280",
                        vertical: "V_720",
                        scan: "PROGRESSIVE",
                        fps: "FPS_50",
                    },
                },
            },
        ]);

        await expect(videoProfileList()).resolves.toEqual([
            {
                id: "interlaced",
                label: "Interlaced",
                resolution: { horizontal: "H_1920", vertical: "V_1080", scan: "INTERLACED", fps: "FPS_25" },
                _resolution: "1920x1080i25",
            },
            {
                id: "progressive",
                label: "Progressive",
                resolution: { horizontal: "H_1280", vertical: "V_720", scan: "PROGRESSIVE", fps: "FPS_50" },
                _resolution: "1280x720p50",
            },
        ]);
    });
});
