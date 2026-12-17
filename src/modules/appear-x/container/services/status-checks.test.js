jest.mock("@core/config-get", () => jest.fn());
jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));

const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const checkAlarms = require("./status-checkalarms");
const checkServices = require("./status-checkservices");

describe("status check services", () => {
    beforeEach(() => jest.clearAllMocks());

    test("maps non-ignored alarms to status items and filters ignored text case-insensitively", async () => {
        configGet.mockResolvedValue({ ignoredAlarms: ["No signal"] });
        mongoSingle.get.mockResolvedValue([
            { objectId: "alarm-1", name: "Video", message: "Signal lost", severity: "CRITICAL" },
            { objectId: "alarm-2", name: "Video", message: "No Signal detected", severity: "WARNING" },
            { objectId: "alarm-3", name: "Input", message: "Recovered", severity: "NOTICE" },
        ]);

        const result = await checkAlarms();

        expect(result).toHaveLength(2);
        expect(result).toMatchObject([
            { key: "alarm-1", message: "Signal lost", type: "warning", flags: [] },
            { key: "alarm-3", message: "Recovered", type: "info", flags: [] },
        ]);
    });

    test("returns no alarm status when configuration is absent or the check fails", async () => {
        configGet.mockResolvedValue(null);
        await expect(checkAlarms()).resolves.toEqual([]);

        configGet.mockResolvedValue({ ignoredAlarms: [] });
        mongoSingle.get.mockRejectedValue(new Error("storage unavailable"));
        await expect(checkAlarms()).resolves.toEqual([]);
    });

    test("reports active, idle, and empty encoder service states", async () => {
        mongoSingle.get.mockResolvedValue([
            { value: { enabled: false } },
            { value: { enabled: true } },
        ]);
        await expect(checkServices()).resolves.toMatchObject({
            key: "servicesactive",
            message: "1 service(s) enabled",
            type: "success",
        });

        mongoSingle.get.mockResolvedValue([{ value: { enabled: false } }]);
        await expect(checkServices()).resolves.toMatchObject({
            key: "servicestotal",
            message: "1 service(s) defined and idle",
            type: "default",
        });

        mongoSingle.get.mockResolvedValue([]);
        await expect(checkServices()).resolves.toEqual([]);
    });

    test("returns an empty status list when the service check fails", async () => {
        mongoSingle.get.mockRejectedValue(new Error("storage unavailable"));

        await expect(checkServices()).resolves.toEqual([]);
    });
});
