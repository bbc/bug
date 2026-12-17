require("module-alias/register");

jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock("@core/config-get", () => jest.fn());
jest.mock("@core/logger", () => (owner) => {
    const filename = require("node:path").basename(owner.filename);
    const log = (level, message) => {
        const token = process.env.APPEAR_X_TEST_TOKEN;
        const text = String(message).split("\n").filter((line) => !/^\s+at\s/.test(line)).join("\n");
        process.stderr.write(`${level}: ${filename}: ${token ? text.split(token).join("[redacted]") : text}\n`);
    };
    return {
        debug: () => {},
        info: () => {},
        http: () => {},
        warning: (message) => log("warning", message),
        error: (message) => log("error", message),
    };
});
jest.mock("@utils/appearx-api", () => {
    const AppearXAPI = jest.requireActual("@utils/appearx-api");
    return class extends AppearXAPI {
        constructor(options) {
            super(options);
            this.connect = async () => {
                this.token = process.env.APPEAR_X_TEST_TOKEN;
                return true;
            };
        }
    };
});

const AppearXAPI = require("@utils/appearx-api");
const mongoSingle = require("@core/mongo-single");
const configGet = require("@core/config-get");
const encoderEnable = require("../services/mpegencoderservice-enable");
const encoderDisable = require("../services/mpegencoderservice-disable");
const encoderRename = require("../services/mpegencoderservice-rename");
const encoderSetVideoProfile = require("../services/mpegencoderservice-setvideoprofile");
const encoderServiceUpdate = require("@utils/mpegencoderservice-update");

const host = process.env.APPEAR_X_TEST_HOST;
const token = process.env.APPEAR_X_TEST_TOKEN;
const selection = process.env.APPEAR_X_TEST_WRITE && JSON.parse(process.env.APPEAR_X_TEST_WRITE);
delete process.env.APPEAR_X_TEST_WRITE;
if (!host || !token) throw new Error("Device test session is unavailable.");

const api = new AppearXAPI({ host });
api.token = token;
configGet.mockResolvedValue({ address: host });

async function read(method) {
    let result;
    try {
        result = await api.post({
            path: "mmi/service_encoderpool/api/jsonrpc",
            method: `Xger:2.65/${method}`,
        });
    } catch (error) {
        throw new Error(`Failed to read ${method}: ${error.message.split(token).join("[redacted]")}`);
    }
    if (!Array.isArray(result?.data)) throw new Error(`${method} did not return an array.`);
    return result.data;
}

async function readService(key) {
    const services = await read("coderService/GetCoderServices");
    const service = services.find((item) => item.key === key);
    if (!service || typeof service.value?.label !== "string") {
        throw new Error("Selected encoder service is unavailable.");
    }
    return service;
}

async function rename(service, label) {
    mongoSingle.get.mockResolvedValue([structuredClone(service)]);
    mongoSingle.set.mockResolvedValue(true);
    if (!(await encoderRename(service.key, label))) throw new Error("Encoder service update was not confirmed.");
}

async function writeCachedService(service, operation) {
    mongoSingle.get.mockResolvedValue([structuredClone(service)]);
    mongoSingle.set.mockResolvedValue(true);
    if (!(await operation(service.key))) throw new Error("Encoder service update was not confirmed.");
}

async function writeService(service, change) {
    const updated = structuredClone(service);
    change(updated);
    if (!(await encoderServiceUpdate(updated))) throw new Error("Encoder service update was not confirmed.");
}

async function restore(key, get, set, originalValue, testValue) {
    const current = await readService(key);
    const value = get(current);
    if (value === originalValue) return;
    if (value === testValue) {
        await set(current, originalValue);
        const restored = await readService(key);
        if (get(restored) !== originalValue) throw new Error("Restored value was not confirmed.");
    } else {
        throw new Error("The value changed unexpectedly; it was not overwritten.");
    }
}

async function selectedService() {
    const service = await readService(selection.key);
    if (service.value.label !== selection.originalLabel || service.value.slot !== selection.slot ||
        service.value.video?.source?.sdi?.connectors !== selection.connectors) {
        throw new Error("The selected service changed since confirmation; no write was attempted.");
    }
    return service;
}

async function checkChange(field, get, set, testValue, expectedOriginal) {
    const original = await selectedService();
    const originalValue = get(original);
    if (originalValue == null) throw new Error(`${field} is unavailable on the selected service.`);
    if (expectedOriginal !== undefined && originalValue !== expectedOriginal) {
        throw new Error(`${field} changed before the test; no write was attempted.`);
    }
    const value = typeof testValue === "function" ? testValue(originalValue) : testValue;
    let testError;
    let restoreError;
    try {
        await set(original, value);
        const updated = await readService(selection.key);
        expect(get(updated)).toBe(value);
    } catch (error) {
        testError = error;
    } finally {
        try {
            await restore(selection.key, get, set, originalValue, value);
        } catch (error) {
            restoreError = error;
        }
    }

    const redact = (error) => error.message.split(token).join("[redacted]");
    if (restoreError) {
        throw new Error(
            `${testError ? `Write test failed: ${redact(testError)}. ` : ""}` +
            `Could not confirm restoration: ${redact(restoreError)}. ` +
            `Check service ${JSON.stringify(selection.key)} and restore ${field} to ${JSON.stringify(originalValue)} manually.`
        );
    }
    if (testError) throw new Error(`Write test failed; original ${field} verified: ${redact(testError)}`);
}

let writeBlocked = false;
function deviceTest(name, run, timeout = 120000, available = true) {
    (selection && available ? test : test.skip)(name, async () => {
        if (writeBlocked) throw new Error("Further device writes were stopped after an earlier failure.");
        process.stderr.write(`Running device write: ${name}\n`);
        try {
            await run();
        } catch (error) {
            writeBlocked = true;
            throw error;
        }
    }, timeout);
}

deviceTest("updates and restores the service name", async () => {
    await checkChange("name", (service) => service.value.label, rename, selection.temporaryLabel);
});

for (const enabled of [true, false]) {
    deviceTest(`updates and restores the ${enabled ? "enabled" : "disabled"} state`, async () => {
        await checkChange(
            "enabled state",
            (service) => {
                if (typeof service.value.enabled !== "boolean") throw new Error("Enabled state is not a boolean.");
                return service.value.enabled;
            },
            (service, value) => writeCachedService(service, value ? encoderEnable : encoderDisable),
            enabled
        );
    });
}

deviceTest("updates and restores the video profile (requires an alternative)", async () => {
    const service = await selectedService();
    const original = service.value.video?.profile?.id;
    if (typeof original !== "string") throw new Error("Video profile is unavailable on the selected service.");
    const profiles = await read("videoProfile/GetVideoProfiles");
    if (!profiles.some((profile) => profile.key === original)) {
        throw new Error("The current video profile is unavailable; no write was attempted.");
    }
    const alternative = profiles.find((profile) => typeof profile?.key === "string" && profile.key !== original);
    if (!alternative) throw new Error("The alternative video profile is no longer available.");
    await checkChange(
        "video profile",
        (item) => item.value.video?.profile?.id,
        (item, value) => writeCachedService(item, (key) => encoderSetVideoProfile(key, value)),
        alternative.key,
        original
    );
}, 120000, selection?.videoAlternative);

deviceTest("updates and restores the colour profile (requires an alternative)", async () => {
    const service = await selectedService();
    const original = service.value.color?.value?.profile?.id;
    if (typeof original !== "string") throw new Error("The assigned colour profile is no longer available.");
    const profiles = await read("colorProfile/GetColorProfiles");
    if (!profiles.some((profile) => profile.key === original)) {
        throw new Error("The current colour profile is unavailable; no write was attempted.");
    }
    const alternative = profiles.find((profile) => typeof profile?.key === "string" && profile.key !== original);
    if (!alternative) throw new Error("The alternative colour profile is no longer available.");
    await checkChange(
        "colour profile",
        (item) => item.value.color?.value?.profile?.id,
        (item, value) => writeService(item, (updated) => { updated.value.color.value.profile.id = value; }),
        alternative.key,
        original
    );
}, 120000, selection?.colorAlternative);

for (const option of ["COLOR_BAR", "BLACK_FRAME", "FREEZE_FRAME", "TEST_GENERATOR"]) {
    deviceTest(`updates and restores signal loss ${option}`, async () => {
        if (option === "TEST_GENERATOR") {
            const service = await selectedService();
            const generatorId = service.value.testGenerator?.value?.profile?.id;
            const profiles = await read("testGeneratorProfile/GetTestGeneratorProfiles");
            if (!profiles.some((profile) => profile.key === generatorId)) {
                throw new Error("The test generator profile is no longer available.");
            }
        }
        await checkChange(
            "signal loss",
            (item) => item.value.signalLoss,
            (item, value) => writeService(item, (updated) => { updated.value.signalLoss = value; }),
            option
        );
    }, 120000, option !== "TEST_GENERATOR" || selection?.testGenerator);
}

require("./video-profile-write")({ deviceTest, selectedService, read, token, selection });
require("./audio-write")({ deviceTest, selectedService, read, token, selection });
require("./output-write")({ deviceTest, selectedService, api, token, selection });
