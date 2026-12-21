jest.mock("@core/logger", () => () => ({ error: jest.fn(), info: jest.fn(), warning: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock("@utils/mpegencoderservice-update", () => jest.fn());

const mongoSingle = require("@core/mongo-single");
const updateEncoderService = require("@utils/mpegencoderservice-update");
const disableService = require("./mpegencoderservice-disable");
const enableService = require("./mpegencoderservice-enable");
const renameService = require("./mpegencoderservice-rename");
const setColorProfile = require("./mpegencoderservice-setcolorprofile");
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

    test("updates the color profile and timestamps the cache after device confirmation", async () => {
        services[0].value.color = {};
        mongoSingle.get.mockResolvedValueOnce(services).mockResolvedValueOnce([{ key: "color-new" }]);

        await expect(setColorProfile("encoder-1", "color-new")).resolves.toBe(true);
        expect(updateEncoderService).toHaveBeenCalledWith(expect.objectContaining({
            value: expect.objectContaining({ color: { value: { profile: { id: "color-new", cpy: {} } } } }),
        }));
        expect(mongoSingle.set).toHaveBeenNthCalledWith(1, "mpegEncoderServicesLastUpdated", expect.any(Date), 60);
        expect(mongoSingle.set).toHaveBeenNthCalledWith(2, "mpegEncoderServices", services, 60);
    });

    test("does not update the encoder cache if the device does not confirm a color change", async () => {
        services[0].value.color = { value: { profile: { id: "original", cpy: {} } } };
        updateEncoderService.mockResolvedValueOnce(false);

        await expect(setColorProfile("encoder-1", "")).rejects.toThrow("Device did not confirm");
        expect(services[0].value.color.value.profile.id).toBe("original");
        expect(mongoSingle.set).not.toHaveBeenCalled();
    });
});
