jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));
jest.mock("@services/localdata-get", () => jest.fn());
jest.mock("./inputservicesources-get", () => jest.fn());
jest.mock("./ipoutputs-filter", () => jest.fn());
jest.mock("@utils/mpegencoderoutput-editable", () => jest.fn());

const mongoSingle = require("@core/mongo-single");
const localdataGet = require("@services/localdata-get");
const inputServiceSourcesGet = require("./inputservicesources-get");
const ipOutputsFilter = require("./ipoutputs-filter");
const isEditableOutput = require("@utils/mpegencoderoutput-editable");
const getEncoderService = require("./mpegencoderservice-get");

describe("mpegencoderservice-get", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        localdataGet.mockResolvedValue(null);
        mongoSingle.get.mockImplementation(async (name) => {
            const values = {
                chassisInfo: {
                    cards: [
                        { value: { slot: "1", features: ["ipoutput"] } },
                        { value: { slot: "2", features: ["encoder"] } },
                    ],
                },
                mpegEncoderServices: [
                    {
                        key: "encoder-1",
                        value: {
                            video: { profile: { id: "video-1" } },
                            testGenerator: { value: { profile: { id: "generator-1" } } },
                        },
                    },
                ],
                mpegEncodeVideoProfiles: [{ key: "video-1", value: { resolution: { vertical: "V_1080", fps: "FPS_50" } } }],
                mpegEncodeTestGeneratorProfiles: [{ key: "generator-1", value: { label: "Generator" } }],
            };
            return values[name];
        });
        inputServiceSourcesGet.mockResolvedValue({
            inputServiceKeys: ["input-1"],
            outputServiceKeys: ["input-1"],
            outputsKnown: true,
        });
        const editableOutput = { key: "editable" };
        const readonlyOutput = { key: "readonly" };
        ipOutputsFilter.mockResolvedValue([editableOutput, readonlyOutput]);
        isEditableOutput.mockImplementation((item) => item.key === "editable");
    });

    test("returns pending local changes without reloading device data", async () => {
        const localdata = { encoderService: { key: "encoder-1" }, outputs: [] };
        localdataGet.mockResolvedValue(localdata);

        await expect(getEncoderService("encoder-1")).resolves.toBe(localdata);
        expect(mongoSingle.get).not.toHaveBeenCalled();
    });

    test("assembles service, profiles, card slots, and editable output IDs", async () => {
        const result = await getEncoderService("encoder-1");

        expect(result).toMatchObject({
            encoderService: { key: "encoder-1" },
            videoProfile: { key: "video-1" },
            originalVideoFormat: { vertical: "V_1080", fps: "FPS_50" },
            testGeneratorProfile: { key: "generator-1" },
            ipOutputCards: ["1"],
            inputServiceKeys: ["input-1"],
            outputServiceKeys: ["input-1"],
            outputsKnown: true,
            outputs: [{ key: "editable" }, { key: "readonly" }],
            editableOutputKeys: ["editable"],
        });
        expect(ipOutputsFilter).toHaveBeenCalledWith(["input-1"]);
    });

    test("does not discover outputs for an unknown input mapping", async () => {
        inputServiceSourcesGet.mockResolvedValue({
            inputServiceKeys: [],
            outputServiceKeys: [],
            outputsKnown: false,
        });

        const result = await getEncoderService("encoder-1");

        expect(result.outputsKnown).toBe(false);
        expect(result.outputs).toEqual([]);
        expect(result.editableOutputKeys).toEqual([]);
        expect(ipOutputsFilter).not.toHaveBeenCalled();
    });
});
