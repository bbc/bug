jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));

const mongoSingle = require("@core/mongo-single");
const inputServiceSourcesGet = require("./inputservicesources-get");

describe("inputservicesources-get", () => {
    beforeEach(() => jest.clearAllMocks());

    test("maps connector sources and marks only Flow service sources as output-capable", async () => {
        mongoSingle.get.mockResolvedValue([
            {
                value: {
                    name: "2:1",
                    sources: [
                        { key: "input-a", value: { nodeType: "Flow::FlowSource::ServiceSource::Mpeg" } },
                        { key: "input-b", value: { nodeType: "Flow::FlowSource::Other" } },
                    ],
                },
            },
        ]);

        await expect(inputServiceSourcesGet({
            value: { slot: "2", video: { source: { sdi: { connectors: "SDI_1B" } } } },
        })).resolves.toEqual({
            inputServiceKeys: ["input-a", "input-b"],
            outputServiceKeys: ["input-a"],
            outputsKnown: true,
        });
        expect(mongoSingle.get).toHaveBeenCalledWith("mpegInputServices");
    });

    test("does not query input services for an unsupported connector", async () => {
        await expect(inputServiceSourcesGet({
            value: { slot: "2", video: { source: { ip: {} } } },
        })).resolves.toEqual({ inputServiceKeys: [], outputServiceKeys: [], outputsKnown: false });
        expect(mongoSingle.get).not.toHaveBeenCalled();
    });

    test("rejects unavailable or malformed source data", async () => {
        mongoSingle.get.mockResolvedValue(null);
        await expect(inputServiceSourcesGet({
            value: { slot: "2", video: { source: { sdi: { connectors: "SDI_1A" } } } },
        })).rejects.toThrow("Input service data is unavailable");

        mongoSingle.get.mockResolvedValue([
            { value: { name: "2:0", sources: [{ key: " " }] } },
        ]);
        await expect(inputServiceSourcesGet({
            value: { slot: "2", video: { source: { sdi: { connectors: "SDI_1A" } } } },
        })).rejects.toThrow("Input service data contains invalid source IDs");
    });
});
