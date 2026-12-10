jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/status-checkmongosingle", () => jest.fn());
jest.mock("@core/heartbeat", () => ({ statusCheckHeartbeat: jest.fn() }));
jest.mock("@core/status-checkconfig", () => jest.fn());
jest.mock("@services/chassis-features", () => jest.fn());
jest.mock("./status-checkalarms", () => jest.fn());
jest.mock("./status-checkservices", () => jest.fn());

const statusCheckMongoSingle = require("@core/status-checkmongosingle");
const { statusCheckHeartbeat } = require("@core/heartbeat");
const statusCheckConfig = require("@core/status-checkconfig");
const chassisFeatures = require("@services/chassis-features");
const statusCheckAlarms = require("./status-checkalarms");
const statusCheckServices = require("./status-checkservices");
const getStatus = require("./status-get");

describe("status-get", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        chassisFeatures.mockResolvedValue(["encoder"]);
        statusCheckHeartbeat.mockResolvedValue([{ key: "heartbeat", message: "ok" }]);
        statusCheckMongoSingle.mockResolvedValue([{ key: "chassis", message: "ok" }]);
        statusCheckAlarms.mockResolvedValue([{ key: "alarms" }]);
        statusCheckServices.mockResolvedValue([{ key: "services" }]);
        statusCheckConfig.mockResolvedValue([{ key: "config" }]);
    });

    test("combines connection, chassis, encoder, alarm, service, and config checks", async () => {
        const result = await getStatus();

        expect(result).toEqual([
            { key: "heartbeat", message: "ok" },
            { key: "chassis", message: "ok" },
            { key: "mpegEncoderHeartbeat", message: "ok" },
            { key: "alarms" },
            { key: "services" },
            { key: "config" },
        ]);
        expect(statusCheckHeartbeat).toHaveBeenNthCalledWith(1, {
            collectionName: "mpegEncoderHeartbeat",
            timeout: 60,
            errorMessage: "No recent successful MPEG encoder data update.",
        });
        expect(statusCheckMongoSingle).toHaveBeenCalledWith(expect.objectContaining({
            collectionName: "chassisInfo",
            timeoutSeconds: 60,
        }));
    });

    test("skips encoder heartbeat checks when the chassis has no encoder feature", async () => {
        chassisFeatures.mockResolvedValue([]);

        await getStatus();

        expect(statusCheckHeartbeat).toHaveBeenCalledTimes(1);
    });

    test("returns an empty list when a status dependency fails", async () => {
        chassisFeatures.mockRejectedValue(new Error("storage unavailable"));

        await expect(getStatus()).resolves.toEqual([]);
    });
});
