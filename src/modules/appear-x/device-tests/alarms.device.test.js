"use strict";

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
delete process.env.APPEAR_X_TEST_HOST;
delete process.env.APPEAR_X_TEST_TOKEN;
if (!host || !token) throw new Error("Device test session is unavailable.");

const api = new AppearXAPI({ host });
api.token = token;

test("reads and maps active alarms for module status", async () => {
    let result;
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
    for (const alarm of result.data) {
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
    }

    const set = jest.fn();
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
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0][0]).toBe("alarms");
    const mapped = set.mock.calls[0][1];
    expect(mapped).toHaveLength(result.data.length);

    const severityTypes = { EVENT: "info", NOTICE: "info", WARNING: "warning", MAJOR: "warning", CRITICAL: "warning" };
    configGet.mockResolvedValue({ ignoredAlarms: [] });
    mongoSingle.get.mockResolvedValue(mapped);
    const statuses = await statusCheckAlarms();
    expect(statuses).toHaveLength(result.data.length);
    for (const [index, alarm] of result.data.entries()) {
        const message = [alarm.details || alarm.alarmDescription];
        if (alarm.configObjectLabel) message.push(alarm.configObjectLabel);
        expect(mapped[index].id === alarm.alarmId).toBe(true);
        expect(mapped[index].name === alarm.alarmName).toBe(true);
        expect(mapped[index].date.getTime()).toBe(Number(alarm.timeSet) * 1000);
        expect(statuses[index].key === alarm.configObjectId).toBe(true);
        expect(statuses[index].message === message.join(" - ")).toBe(true);
        expect(statuses[index].type).toBe(severityTypes[alarm.severity]);
    }

    for (const field of ["name", "message"]) {
        const sample = mapped.find((alarm) => alarm[field].length > 0);
        if (sample) {
            const ignored = sample[field].toUpperCase();
            configGet.mockResolvedValue({ ignoredAlarms: [ignored] });
            const filtered = await statusCheckAlarms();
            const expected = mapped.filter(
                (alarm) => !alarm.name.toLowerCase().includes(ignored.toLowerCase()) &&
                    !alarm.message.toLowerCase().includes(ignored.toLowerCase())
            );
            expect(filtered).toHaveLength(expected.length);
            expect(filtered.length).toBeLessThan(statuses.length);
            for (const [index, alarm] of expected.entries()) {
                expect(filtered[index].key === alarm.objectId).toBe(true);
            }
        }
    }

    console.log(`active alarms: ${result.data.length} returned${result.data.length === 0 ? "; alarm fields not exercised" : ""}`);
});
