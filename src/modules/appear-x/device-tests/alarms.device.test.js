require("module-alias/register");

jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));
jest.mock("@core/config-get", () => jest.fn());

const AppearXAPI = require("../utils/appearx-api");
const alarmsTask = require("../workers/tasks/alarms");
const statusCheckAlarms = require("../services/status-checkalarms");
const mongoSingle = require("@core/mongo-single");
const configGet = require("@core/config-get");

const host = process.env.APPEAR_X_TEST_HOST;
const token = process.env.APPEAR_X_TEST_TOKEN;
const discovery = JSON.parse(process.env.APPEAR_X_TEST_DISCOVERY);
delete process.env.APPEAR_X_TEST_HOST;
delete process.env.APPEAR_X_TEST_TOKEN;
if (!host || !token) throw new Error("Device test session is unavailable.");

const api = new AppearXAPI({ host });
api.token = token;
let result;
let mapped;
let statuses;
const set = jest.fn();

beforeAll(async () => {
    try {
        result = await api.post({
            path: "mmi/api/jsonrpc",
            method: "mmi:5.1/alarms/GetActiveAlarms",
            params: { query: {} },
        });
    } catch (error) {
        throw new Error(error.message.split(token).join("[redacted]"));
    }
    expect(Array.isArray(result?.data)).toBe(true);
    await alarmsTask({
        api: {
            runTaskExclusive: (task) => task(),
            refreshSession: async () => true,
            post: async ({ path, method, params }) => {
                expect(path).toBe("mmi/api/jsonrpc");
                expect(method).toBe("mmi:5.1/alarms/GetActiveAlarms");
                expect(params).toEqual({ query: {} });
                return result;
            },
        },
        mongoSingle: { set },
    });
    mapped = set.mock.calls[0]?.[1];
    configGet.mockResolvedValue({ ignoredAlarms: [] });
    mongoSingle.get.mockResolvedValue(mapped);
    statuses = await statusCheckAlarms();
});

test("polls and caches active alarms", () => {
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0][0]).toBe("alarms");
    expect(mapped).toHaveLength(result.data.length);
    expect(statuses).toHaveLength(result.data.length);
});

(discovery.alarms ? test : test.skip)("validates active alarm fields and maps status", () => {
    expect(result.data.length).toBeGreaterThan(0);
    const severityTypes = { EVENT: "info", NOTICE: "info", WARNING: "warning", MAJOR: "warning", CRITICAL: "warning" };
    for (const [index, alarm] of result.data.entries()) {
        expect(typeof alarm?.alarmId).toBe("string");
        expect(typeof alarm?.alarmName).toBe("string");
        expect(["EVENT", "NOTICE", "WARNING", "MAJOR", "CRITICAL"]).toContain(alarm?.severity);
        if (alarm.details) {
            expect(typeof alarm.details).toBe("string");
        } else {
            expect(typeof alarm.alarmDescription).toBe("string");
        }
        if (alarm.configObjectLabel) expect(typeof alarm.configObjectLabel).toBe("string");
        expect(typeof alarm.configObjectId).toBe("string");
        expect(["string", "number"]).toContain(typeof alarm.timeSet);
        expect(/^-?\d+$/.test(String(alarm.timeSet))).toBe(true);
        expect(Number.isSafeInteger(Number(alarm.timeSet))).toBe(true);
        expect(Number.isFinite(new Date(Number(alarm.timeSet) * 1000).getTime())).toBe(true);
        const message = [alarm.details || alarm.alarmDescription];
        if (alarm.configObjectLabel) message.push(alarm.configObjectLabel);
        expect(mapped[index].id).toBe(alarm.alarmId);
        expect(mapped[index].name).toBe(alarm.alarmName);
        expect(mapped[index].date.getTime()).toBe(Number(alarm.timeSet) * 1000);
        expect(statuses[index].key).toBe(alarm.configObjectId);
        expect(statuses[index].message).toBe(message.join(" - "));
        expect(statuses[index].type).toBe(severityTypes[alarm.severity]);
    }
});

for (const [field, available] of [["name", discovery.alarmNames], ["message", discovery.alarmMessages]]) {
    (available ? test : test.skip)(`filters ignored alarms by ${field}`, async () => {
        const sample = mapped.find((alarm) => alarm[field].length > 0);
        if (!sample) throw new Error(`An alarm with a ${field} is no longer available.`);
        const ignored = sample[field].toUpperCase();
        configGet.mockResolvedValue({ ignoredAlarms: [ignored] });
        const filtered = await statusCheckAlarms();
        const expected = mapped.filter(
            (alarm) => !alarm.name.toLowerCase().includes(ignored.toLowerCase()) &&
                !alarm.message.toLowerCase().includes(ignored.toLowerCase())
        );
        expect(filtered).toHaveLength(expected.length);
        expect(filtered.length).toBeLessThan(statuses.length);
        for (const [index, alarm] of expected.entries()) expect(filtered[index].key).toBe(alarm.objectId);
    });
}
