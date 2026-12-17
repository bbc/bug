jest.mock("@core/config-get", () => jest.fn());
jest.mock("@core/config-putviacore", () => jest.fn());
jest.mock("@core/logger", () => () => ({ error: jest.fn(), info: jest.fn(), warning: jest.fn() }));

const configGet = require("@core/config-get");
const configPutViaCore = require("@core/config-putviacore");
const protectService = require("./service-protect");
const unprotectService = require("./service-unprotect");

describe("service protection services", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        configPutViaCore.mockResolvedValue(true);
    });

    test("protects a service and avoids duplicate writes", async () => {
        const config = {};
        configGet.mockResolvedValue(config);

        await expect(protectService("encoder-1")).resolves.toBe(true);
        expect(config.protectedServices).toEqual(["encoder-1"]);
        expect(configPutViaCore).toHaveBeenCalledWith(config);

        configGet.mockResolvedValue({ protectedServices: ["encoder-1"] });
        await expect(protectService("encoder-1")).resolves.toBe(false);
        expect(configPutViaCore).toHaveBeenCalledTimes(1);
    });

    test("unprotects only configured protected services", async () => {
        const config = { protectedServices: ["encoder-1", "encoder-2"] };
        configGet.mockResolvedValue(config);

        await expect(unprotectService("encoder-1")).resolves.toBe(true);
        expect(config.protectedServices).toEqual(["encoder-2"]);
        expect(configPutViaCore).toHaveBeenCalledWith(config);

        await expect(unprotectService("missing")).resolves.toBe(false);
        expect(configPutViaCore).toHaveBeenCalledTimes(1);
    });

    test("returns false when configuration is absent", async () => {
        configGet.mockResolvedValue(null);

        await expect(protectService("encoder-1")).resolves.toBe(false);
        await expect(unprotectService("encoder-1")).resolves.toBe(false);
        expect(configPutViaCore).not.toHaveBeenCalled();
    });
});
