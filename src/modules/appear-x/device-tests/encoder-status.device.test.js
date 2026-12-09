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
const discovery = JSON.parse(process.env.APPEAR_X_TEST_DISCOVERY);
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

let services;
let stored;
let response;

beforeAll(async () => {
    services = await read("Xger:2.65/coderService/GetCoderServices");
    expect(Array.isArray(services?.data)).toBe(true);
    for (const service of services.data) {
        expect(typeof service?.key).toBe("string");
        expect(Number.isInteger(service?.value?.slot)).toBe(true);
    }

    stored = new Map([["mpegEncoderServices", services.data]]);
    mongoSingle.get.mockImplementation(async (key) => stored.get(key));
    mongoSingle.set.mockImplementation(async (key, value) => stored.set(key, value));

    await encoderStatusTask({
        api: {
            runTaskExclusive: (task) => task(),
            refreshSession: async () => true,
            post: async ({ path, method, params }) => {
                expect(path).toBe("mmi/service_encoderpool/api/jsonrpc");
                expect(method).toBe("Xger:2.65/serviceStatus/GetServiceStatus");
                expect(params.query).toEqual(services.data.map((service) => ({
                    id: service.key,
                    slot: service.value.slot,
                })));
                response = await read(method, params);
                expect(Array.isArray(response?.data)).toBe(true);
                return response;
            },
        },
        mongoSingle,
    });
    encoderServiceGet.mockImplementation(async (serviceId) => ({
        encoderService: {
            key: serviceId,
            value: {
                slot: services.data.find((service) => service.key === serviceId).value.slot,
                enabled: true,
                audios: [],
                video: { source: services.data.find((service) => service.key === serviceId).value.video.source },
            },
        },
        videoProfile: { value: { resolution: { vertical: "RES_1080", scan: "PROGRESSIVE", fps: "FPS_25" }, bitrate: { cbr: 1000000 } } },
        outputs: [],
        outputsKnown: false,
    }));
}, 120000);

test("polls and caches encoder service status", () => {
    expect(response).toBeDefined();
    expect(stored.get("mpegEncoderServiceStatus")).toBe(response.data);
});

for (const [type, available] of [["SDI", discovery.sdiServices], ["non-SDI", discovery.nonSdiServices]]) {
    (available ? test : test.skip)(`maps ${type} input status`, async () => {
        const selected = services.data.filter((service) =>
            type === "SDI" ? !!service.value.video?.source?.sdi : !service.value.video?.source?.sdi
        );
        if (!selected.length) throw new Error(`${type} encoder services are no longer available.`);
        for (const service of selected) {
            const status = response.data.find((entry) => entry?.key === service.key);
            const source = service.value.video?.source;
            const sdiStatus = source?.sdi && status?.value?.sdi?.[0]?.value;
            if (sdiStatus) {
                expect(typeof sdiStatus.videoLockInput).toBe("boolean");
                expect(typeof sdiStatus.videoMode).toBe("string");
            }

            const blocks = await encoderStatusGet("device-test", service.key);
            if (!source?.sdi) {
                expect(blocks.some((block) => block.image)).toBe(false);
            }
            const input = blocks.find((block) => block.label === "Input");
            expect(input).toBeDefined();
            expect(input.state).toBe(sdiStatus?.videoLockInput ? "success" : "inactive");
            if (!sdiStatus) {
                expect(input.items).toEqual([Object.keys(source || {}).join(", ").toUpperCase() || "Unknown", "Status unknown"]);
            } else {
                expect(input.items[0]).toBe("SDI");
                expect(typeof input.items[1]).toBe("string");
            }
        }
    });
}
