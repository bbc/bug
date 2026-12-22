jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock("@services/localdata-get", () => jest.fn());
jest.mock("@services/localdata-revert", () => jest.fn());
jest.mock("@services/inputservicesources-get", () => jest.fn());
jest.mock("@services/ipoutputs-filter", () => jest.fn());
jest.mock("@utils/mpegencoderservice-update", () => jest.fn());
jest.mock("@utils/mpegencoderoutputs-update", () => jest.fn());
jest.mock("@utils/mpegencodevideoprofile-update", () => jest.fn());
jest.mock("@utils/mpegencodertestgeneratorprofile-update", () => jest.fn());
jest.mock("@utils/dbitem-update", () => jest.fn());
jest.mock("@utils/dbitem-delete", () => jest.fn());
jest.mock("@utils/mpegencoderoutput-editable", () => jest.fn());

const mongoSingle = require("@core/mongo-single");
const localdataGet = require("@services/localdata-get");
const inputServiceSourcesGet = require("@services/inputservicesources-get");
const updateEncoderService = require("@utils/mpegencoderservice-update");
const saveEncoderService = require("./mpegencoderservice-save");

const videoProfile = {
    codec: "AVC",
    latency: "NORMAL",
    resolution: { vertical: "V_1080", horizontal: "H_1920", fps: "FPS_50", scan: "PROGRESSIVE" },
    cparams: { avc: {} },
    gop: { structure: "IPB" },
    bitrate: { cbr: 20000000 },
};

describe("mpegencoderservice-save", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mongoSingle.get.mockResolvedValue([{ key: "video-1", value: videoProfile }]);
        localdataGet.mockResolvedValue(null);
    });

    test("rejects when there are no pending changes", async () => {
        await expect(saveEncoderService("encoder-1")).rejects.toThrow(
            "Failed to validate pending changes: No pending changes to save."
        );
        expect(updateEncoderService).not.toHaveBeenCalled();
    });

    test("rejects when the saved output mapping no longer matches the device", async () => {
        const encoderService = { key: "encoder-1" };
        const profile = { key: "video-1", value: videoProfile };
        localdataGet.mockResolvedValue({
            encoderService,
            videoProfile: profile,
            original: { encoderService, videoProfile: profile, outputs: [{ key: "output-1" }] },
            outputs: [],
            outputsKnown: false,
            inputServiceKeys: [],
        });
        inputServiceSourcesGet.mockResolvedValue({
            inputServiceKeys: ["input-1"],
            outputServiceKeys: ["input-1"],
            outputsKnown: true,
        });

        await expect(saveEncoderService("encoder-1")).rejects.toThrow(
            "Output mapping is unavailable or has changed"
        );
        expect(updateEncoderService).not.toHaveBeenCalled();
    });

    test("rejects pending data without outputs before device writes", async () => {
        localdataGet.mockResolvedValue({
            encoderService: { key: "encoder-1" },
            videoProfile: { key: "video-1", value: videoProfile },
        });

        await expect(saveEncoderService("encoder-1")).rejects.toThrow(
            "Output data is missing from the pending changes"
        );
        expect(updateEncoderService).not.toHaveBeenCalled();
    });
});
