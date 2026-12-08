"use strict";

require("module-alias/register");

jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock("@services/mpegencoderservice-get", () => jest.fn());

const AppearXAPI = require("../utils/appearx-api");
const encoderStatusTask = require("../workers/tasks/encodeservicestatus");
const encoderStatusGet = require("../services/mpegencoderservicestatus-get");
const encoderServiceGet = require("@services/mpegencoderservice-get");
const mongoSingle = require("@core/mongo-single");

const host = process.env.APPEAR_X_TEST_HOST;
const token = process.env.APPEAR_X_TEST_TOKEN;
delete process.env.APPEAR_X_TEST_HOST;
delete process.env.APPEAR_X_TEST_TOKEN;
if (!host || !token) throw new Error("Device test session is unavailable.");

const api = new AppearXAPI({ host });
api.token = token;

async function read(method, params = {}) {
    try {
        return await api.post({ path: "mmi/service_encoderpool/api/jsonrpc", method, params });
    } catch (error) {
        throw new Error(`${method}: ${error.message.split(token).join("[redacted]")}`);
    }
}

test("reads encoder status for the status service", async () => {
    const services = await read("Xger:2.62/coderService/GetCoderServices");
    expect(Array.isArray(services?.data)).toBe(true);
    for (const service of services.data) {
        expect(typeof service?.key).toBe("string");
        expect(Number.isInteger(service?.value?.slot)).toBe(true);
    }

    const stored = new Map([["mpegEncoderServices", services.data]]);
    mongoSingle.get.mockImplementation(async (key) => stored.get(key));
    mongoSingle.set.mockImplementation(async (key, value) => stored.set(key, value));

    let response;
    await encoderStatusTask({
        api: {
            runTaskExclusive: (task) => task(),
            refreshSession: async () => true,
            post: async ({ path, method, params }) => {
                expect(path).toBe("mmi/service_encoderpool/api/jsonrpc");
                expect(method).toBe("Xger:2.31/serviceStatus/GetServiceStatus");
                expect(params.query).toEqual(services.data.map((service) => ({
                    id: service.key,
                    slot: service.value.slot,
                })));
                response = await read("Xger:2.62/serviceStatus/GetServiceStatus", params);
                expect(Array.isArray(response?.data)).toBe(true);
                return response;
            },
        },
        mongoSingle,
    });
    expect(response).toBeDefined();
    expect(stored.get("mpegEncoderServiceStatus") === response.data).toBe(true);

    encoderServiceGet.mockImplementation(async (serviceId) => ({
        encoderService: {
            key: serviceId,
            value: {
                slot: services.data.find((service) => service.key === serviceId).value.slot,
                enabled: true,
                audios: [],
                video: { source: { sdi: { connectors: "SDI_1A" } } },
            },
        },
        videoProfile: { value: { resolution: { vertical: "RES_1080", scan: "PROGRESSIVE", fps: "FPS_25" }, bitrate: 1000000 } },
        outputs: [],
    }));

    let matched = 0;
    let sdiInputs = 0;
    for (const service of services.data) {
        const status = response.data.find((entry) => entry?.key === service.key);
        if (status) {
            matched++;
            expect(Array.isArray(status?.value?.sdi)).toBe(true);
            if (status.value.sdi.length > 0) {
                sdiInputs++;
                expect(typeof status.value.sdi[0]?.value?.videoLockInput).toBe("boolean");
                expect(typeof status.value.sdi[0]?.value?.videoMode).toBe("string");
            }
        }

        const blocks = await encoderStatusGet("device-test", service.key);
        const input = blocks.find((block) => block.label === "Input");
        expect(input).toBeDefined();
        expect(input.state).toBe(status?.value?.sdi[0]?.value?.videoLockInput ? "success" : "inactive");
        if (!status) {
            expect(input.items).toEqual(["Unknown"]);
        } else if (status.value.sdi.length > 0) {
            expect(input.items[0]).toBe("SDI");
            expect(typeof input.items[1]).toBe("string");
        }
    }

    console.log(
        `encoder services: ${services.data.length}, matching statuses: ${matched}, SDI inputs checked: ${sdiInputs}` +
            `${services.data.length === 0 ? "; status consumer not exercised" : ""}` +
            `${services.data.length > 0 && matched === 0 ? "; matching status fields not exercised" : ""}` +
            `${matched > 0 && sdiInputs === 0 ? "; SDI status fields not exercised" : ""}`
    );
}, 120000);
