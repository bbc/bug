jest.mock("@core/logger", () => () => ({ error: jest.fn(), info: jest.fn(), warning: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock("@utils/mpegencoderservice-update", () => jest.fn());

const mongoSingle = require("@core/mongo-single");
const updateEncoderService = require("@utils/mpegencoderservice-update");
const disableService = require("./mpegencoderservice-disable");
const enableService = require("./mpegencoderservice-enable");
const renameService = require("./mpegencoderservice-rename");
const setVideoProfile = require("./mpegencoderservice-setvideoprofile");

const makeService = () => ({
    key: "encoder-1",
    value: { enabled: false, label: "Original", video: { profile: { id: "profile-old" } } },
});

describe("encoder service mutation services", () => {
    let services;

    beforeEach(() => {
        jest.clearAllMocks();
        services = [makeService()];
        mongoSingle.get.mockResolvedValue(services);
        mongoSingle.set.mockResolvedValue(true);
        updateEncoderService.mockResolvedValue(true);
    });

    test.each([
        ["enable", enableService, { enabled: true }],
        ["disable", disableService, { enabled: false }],
    ])("%s updates the device and persists the new enabled state", async (_name, update, expected) => {
        await expect(update("encoder-1")).resolves.toBe(true);

        expect(services[0].value).toMatchObject(expected);
        expect(updateEncoderService).toHaveBeenCalledWith(services[0]);
        expect(mongoSingle.set).toHaveBeenCalledWith("mpegEncoderServices", services, 60);
    });

    test("renames a service and sets its video profile", async () => {
        await expect(renameService("encoder-1", "")).resolves.toBe(true);
        expect(services[0].value.label).toBe("");

        await expect(setVideoProfile("encoder-1", "profile-new")).resolves.toBe(true);
        expect(services[0].value.video.profile.id).toBe("profile-new");
        expect(updateEncoderService).toHaveBeenCalledTimes(2);
        expect(mongoSingle.set).toHaveBeenCalledTimes(2);
    });

    test("returns false without writing when the service is missing", async () => {
        await expect(enableService("missing")).resolves.toBe(false);
        expect(updateEncoderService).not.toHaveBeenCalled();
        expect(mongoSingle.set).not.toHaveBeenCalled();
    });

    test("rejects non-string labels", async () => {
        await expect(renameService("encoder-1", null)).rejects.toThrow("serviceLabel must be a string");
        expect(updateEncoderService).not.toHaveBeenCalled();
    });
});
