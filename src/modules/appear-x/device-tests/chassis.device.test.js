require("module-alias/register");

jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));

const AppearXAPI = require("../utils/appearx-api");
const chassisTask = require("../workers/tasks/chassis");
const chassisFeatures = require("../services/chassis-features");
const chassisIpInterfaces = require("../services/chassis-ipinterfaces");
const encoderServiceGet = require("../services/mpegencoderservice-get");
const statusCheckMongoSingle = require("@core/status-checkmongosingle");
const mongoSingle = require("@core/mongo-single");

const host = process.env.APPEAR_X_TEST_HOST;
const token = process.env.APPEAR_X_TEST_TOKEN;
const discovery = JSON.parse(process.env.APPEAR_X_TEST_DISCOVERY);
delete process.env.APPEAR_X_TEST_HOST;
delete process.env.APPEAR_X_TEST_TOKEN;
if (!host || !token) throw new Error("Device test session is unavailable.");

const api = new AppearXAPI({ host });
api.token = token;

async function read(path, method) {
    try {
        return await api.post({ path, method });
    } catch (error) {
        throw new Error(`${method} at /${path}: ${error.message.split(token).join("[redacted]")}`);
    }
}

const stored = new Map();
let chassisInfo;
let chassisSettings;
const interfaces = [];
const queriedSlots = [];

beforeAll(async () => {
    mongoSingle.set.mockImplementation(async (key, value) => stored.set(key, value));
    mongoSingle.get.mockImplementation(async (key) => stored.get(key));

    await chassisTask({
        api: {
            runTaskExclusive: (task) => task(),
            refreshSession: async () => true,
            post: async ({ path, method }) => {
                if (method === "mmi:5.1/cards/GetChassisInfo" && path === "mmi/api/jsonrpc") {
                    chassisInfo = await read(path, method);
                    expect(Array.isArray(chassisInfo?.data?.cards)).toBe(true);
                    for (const card of chassisInfo.data.cards) {
                        expect(Array.isArray(card?.value?.features)).toBe(true);
                        if (card.value.features.includes("ipinput") || card.value.features.includes("ipoutput")) {
                            expect(Number.isInteger(card.value.slot)).toBe(true);
                        }
                    }
                    return chassisInfo;
                }
                if (method === "mmi:5.1/chassis/GetChassisSettings" && path === "mmi/api/jsonrpc") {
                    chassisSettings = await read(path, method);
                    return chassisSettings;
                }
                const match = /^board\/([0-9a-f]+)\/ui\/firewall-gui\/board\/\1\/api\/jsonrpc$/.exec(path);
                if (method === "ipGateway:1.56/ipinterface/GetIpInterfaces" && match) {
                    const slotNumber = parseInt(match[1], 16);
                    queriedSlots.push(slotNumber);
                    const result = await read(path, method);
                    expect(Array.isArray(result?.data)).toBe(true);
                    for (const entry of result.data) {
                        expect(typeof entry?.key).toBe("string");
                        expect(typeof entry?.value?.name).toBe("string");
                        expect(typeof entry?.value?.label).toBe("string");
                        expect(typeof entry?.value?.ipv4?.ipAddress).toBe("string");
                    }
                    interfaces.push(...result.data);
                    return result;
                }
                throw new Error(`Unexpected chassis worker request: ${method} at /${path}`);
            },
        },
        mongoSingle,
    });
}, 120000);

test("polls chassis data and caches its card and interface results", () => {
    expect(chassisInfo).toBeDefined();
    expect(chassisSettings).toBeDefined();
    expect(stored.get("chassisInfo") === chassisInfo.data).toBe(true);
    expect(stored.get("chassisSettings") === chassisSettings).toBe(true);
    const storedInterfaces = stored.get("ipInterfaces");
    expect(storedInterfaces).toHaveLength(interfaces.length);
    for (const [index, entry] of interfaces.entries()) {
        expect(storedInterfaces[index] === entry).toBe(true);
    }

    const ipCards = chassisInfo.data.cards.filter(
        (card) => card.value.features.includes("ipinput") || card.value.features.includes("ipoutput")
    );
    expect(queriedSlots).toEqual(ipCards.map((card) => card.value.slot));

});

test("maps chassis features and reports a healthy chassis cache", async () => {
    const expectedFeatures = [...new Set(chassisInfo.data.cards.flatMap((card) => card.value.features))];
    expect(await chassisFeatures()).toEqual(expectedFeatures);
    expect(await statusCheckMongoSingle({ collectionName: "chassisInfo" })).toEqual([]);
});

(discovery.interfaces ? test : test.skip)("maps IP interface fields", async () => {
    expect(interfaces.length).toBeGreaterThan(0);
    const mappedInterfaces = await chassisIpInterfaces();
    expect(mappedInterfaces).toHaveLength(interfaces.length);
    for (const [index, entry] of interfaces.entries()) {
        const mapped = mappedInterfaces[index];
        expect(mapped.id === entry.key).toBe(true);
        expect(mapped.name === entry.value.name).toBe(true);
        expect(mapped.label === entry.value.label).toBe(true);
        expect(mapped.isManagementActive === entry.value.isManagementActive).toBe(true);
        expect(mapped.ipv4address === entry.value.ipv4.ipAddress).toBe(true);
    }
});

test("finds IP output cards for encoder consumers", async () => {
    stored.set("mpegEncoderServices", []);
    const encoder = await encoderServiceGet("device-test", false);
    const outputSlots = chassisInfo.data.cards
        .filter((card) => card.value.features.includes("ipoutput"))
        .map((card) => card.value.slot);
    expect(encoder.ipOutputCards).toEqual(outputSlots);
});
