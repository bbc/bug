jest.mock("@core/config-get", () => jest.fn());
jest.mock("@core/logger", () => () => ({ error: jest.fn(), info: jest.fn() }));
jest.mock("@utils/appearx-api", () => jest.fn());

const configGet = require("@core/config-get");
const AppearXAPI = require("@utils/appearx-api");
const updateEncoderService = require("./mpegencoderservice-update");
const updateVideoProfile = require("./mpegencodevideoprofile-update");
const updateTestGeneratorProfile = require("./mpegencodertestgeneratorprofile-update");

const cases = [
    {
        name: "encoder service",
        update: updateEncoderService,
        data: { key: "encoder-1" },
        request: {
            path: "mmi/service_encoderpool/api/jsonrpc",
            method: "Xger:2.65/coderService/SetCoderServices",
            params: { data: [{ key: "encoder-1" }] },
            id: "SetEncoderServices",
        },
    },
    {
        name: "video profile",
        update: updateVideoProfile,
        data: { key: "video-1" },
        request: {
            path: "mmi/service_encoderpool/api/jsonrpc",
            method: "Xger:2.65/videoProfile/SetVideoProfiles",
            params: { data: [{ key: "video-1" }] },
            id: "SetVideoProfiles",
        },
    },
    {
        name: "test generator profile",
        update: updateTestGeneratorProfile,
        data: { key: "generator-1" },
        request: {
            path: "mmi/service_encoderpool/api/jsonrpc",
            method: "Xger:2.65/testGeneratorProfile/SetTestGeneratorProfiles",
            params: { data: [{ key: "generator-1" }] },
            id: "SetTestGeneratorProfiles",
        },
    },
];

describe("encoder profile device update utilities", () => {
    let api;

    beforeEach(() => {
        jest.clearAllMocks();
        configGet.mockResolvedValue({
            address: "appear.example",
            username: "test-user",
            password: "test-password",
        });
        api = {
            connect: jest.fn().mockResolvedValue(true),
            post: jest.fn().mockResolvedValue({ success: true }),
        };
        AppearXAPI.mockImplementation(() => api);
    });

    test.each(cases)("$name sends its expected API request", async ({ update, data, request }) => {
        await expect(update(data)).resolves.toEqual({ success: true });

        expect(AppearXAPI).toHaveBeenCalledWith({
            host: "appear.example",
            username: "test-user",
            password: "test-password",
        });
        expect(api.connect).toHaveBeenCalledTimes(1);
        expect(api.post).toHaveBeenCalledWith(request);
    });

    test.each(cases)("$name rejects when the device connection fails", async ({ update, data }) => {
        api.connect.mockResolvedValue(false);

        await expect(update(data)).rejects.toThrow("Device connection failed");
        expect(api.post).not.toHaveBeenCalled();
    });

    test("rejects when device configuration is absent", async () => {
        configGet.mockResolvedValue(null);

        await expect(updateEncoderService({ key: "encoder-1" }))
            .rejects.toThrow("Device configuration is unavailable");
        expect(AppearXAPI).not.toHaveBeenCalled();
    });
});
