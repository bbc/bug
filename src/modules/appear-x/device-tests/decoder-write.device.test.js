require("module-alias/register");

jest.mock("@core/config-get", () => jest.fn());
jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock("@services/mpegdecoderservice-draft-store", () => ({ get: jest.fn(), setPart: jest.fn() }));
jest.mock("@utils/appearx-api", () => jest.fn());

const { isDeepStrictEqual } = require("node:util");
const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const store = require("@services/mpegdecoderservice-draft-store");
const AppearXAPI = require("@utils/appearx-api");
const RealAppearXAPI = jest.requireActual("@utils/appearx-api");
const { decoderPath, getServices, setServices, deviceSession, poll } = require("./decoder-device");
const output = require("../services/mpegdecoderservice-output-draft");
const audio = require("../services/mpegdecoderservice-audio-draft");
const setSource = require("../services/mpegdecoderservice-input-setsource");
const updateService = require("../utils/mpegdecoderservice-update");

const host = process.env.APPEAR_X_TEST_HOST;
const token = process.env.APPEAR_X_TEST_TOKEN;
const selection = JSON.parse(process.env.APPEAR_X_TEST_DECODER_WRITE || "null");
const { decoder } = JSON.parse(process.env.APPEAR_X_TEST_DISCOVERY);
delete process.env.APPEAR_X_TEST_DECODER_WRITE;
delete process.env.APPEAR_X_TEST_HOST;
delete process.env.APPEAR_X_TEST_TOKEN;

const equal = (a, b) => isDeepStrictEqual(a, b, true);
const audioEntry = (value, uid) => value.audios?.find((entry) => entry?.main?.uid === uid);
const setting = (value, change) => {
    if (change.field === "source") return value.video?.source?.ts?.sources;
    if (change.field === "audio level") return audioEntry(value, change.uid)?.main.levelAdjustment;
    return value[change.field];
};
function replaceSetting(value, change, target) {
    if (change.field === "source") {
        const { video } = value;
        return { ...value, video: { ...video, source: { ...video.source, ts: { ...video.source.ts, sources: target } } } };
    }
    if (change.field === "audio level") {
        const audios = value.audios.map((entry) =>
            entry?.main?.uid === change.uid ? { ...entry, main: { ...entry.main, levelAdjustment: target } } : entry
        );
        return { ...value, audios };
    }
    return { ...value, [change.field]: target };
}

let session;
let stored;
let pending;
let guard;
let blocked = false;

function selected(entries) {
    const matches = entries.filter((entry) => entry?.key === selection.key);
    const service = matches[0];
    if (matches.length !== 1 || service.value?.coderType !== "DECODER" ||
        service.value.slot !== selection.slot || service.value.video?.destination?.sdi?.connectors !== selection.connector) {
        throw new Error("The selected decoder is unavailable or its output assignment changed.");
    }
    return service;
}

async function readSelected() {
    const { data } = await session.read({ path: decoderPath, method: getServices });
    return selected(data);
}

if (selection) {
    beforeAll(async () => {
        // Keep clones of device JSON in Jest's realm so the service's strict comparisons behave as in production.
        jest.spyOn(globalThis, "structuredClone").mockImplementation((value) => JSON.parse(JSON.stringify(value)));
        session = deviceSession(host, token, RealAppearXAPI);
        stored = await poll(session, decoder.chassis);
        configGet.mockResolvedValue({ address: host });
        mongoSingle.get.mockImplementation(async (key) => stored.get(key));
        mongoSingle.set.mockImplementation(async (key, value) => stored.set(key, value));
        store.get.mockImplementation(async () => pending);
        store.setPart.mockImplementation(async (_key, part, value) => { pending = value ? { [part]: value } : null; });
        AppearXAPI.mockImplementation(() => ({
            connect: async () => true,
            post: async (request) => {
                if (request.path === decoderPath && request.method === setServices) {
                    const data = request.params?.data;
                    const updated = data?.[0];
                    if (!guard?.latest || data?.length !== 1 || updated?.key !== selection.key ||
                        !equal(setting(guard.latest.value, guard.change), guard.from) ||
                        !equal(updated, {
                            ...guard.latest, value: replaceSetting(guard.latest.value, guard.change, guard.to),
                        })) {
                        throw new Error("Refusing a decoder write that differs from the confirmed change.");
                    }
                    guard.attempted = true;
                    return session.writeService(selection.key, updated);
                }
                const result = await session.read(request);
                if (guard && request.path === decoderPath && request.method === getServices) {
                    guard.latest = selected(result.data);
                }
                return result;
            },
        }));
    }, 120000);
    afterAll(() => jest.restoreAllMocks());
}

async function applyChange(change) {
    const { field, current, alternate, uid, next } = change;
    if (field === "source") {
        await setSource(selection.key, alternate.id, current.id, alternate.inputId, current.inputId);
    } else if (field === "audio level") {
        await audio.stage(selection.key, "update", uid, "levelAdjustment", next.value);
        await audio.save(selection.key);
    } else {
        await output.stage(selection.key, field, field === "additionalLatency" ? next.value : next);
        await output.save(selection.key);
    }
}

async function restoreChange(change) {
    const { original, next } = change;
    const current = setting((await readSelected()).value, change);
    if (!equal(current, original)) {
        if (!equal(current, next)) throw new Error("The value changed unexpectedly; it was not overwritten.");
        guard = { change, from: next, to: original };
        await updateService(selection.key, (value) => replaceSetting(value, change, original), {
            verify: (value) => equal(setting(value, change), original),
        });
    }
    if (!equal(setting((await readSelected()).value, change), original)) {
        throw new Error("The original value could not be confirmed by readback.");
    }
}

async function verifyChange(change) {
    const { field, original, next, uid } = change;
    const before = await readSelected();
    if (before.value.label !== selection.label || !equal(setting(before.value, change), original)) {
        throw new Error("The selected decoder changed since confirmation; no write was attempted.");
    }
    stored.set("mpegDecoderServices", [before]);
    pending = null;
    guard = { change, from: original, to: next };
    let writeError;
    let restoreError;
    try {
        await applyChange(change);
        if (!equal(setting((await readSelected()).value, change), next)) {
            throw new Error("The device did not return the requested value.");
        }
    } catch (error) {
        writeError = session.redact(error);
    } finally {
        try {
            if (guard.attempted) await restoreChange(change);
        } catch (error) {
            restoreError = session.redact(error);
        } finally {
            guard = null;
        }
    }
    if (restoreError !== undefined) {
        throw new Error(
            `${writeError !== undefined ? `Write failed: ${writeError}. ` : ""}` +
            `Restoration could not be confirmed: ${restoreError}. ` +
            `Check decoder ${JSON.stringify(selection.label)} (id ${JSON.stringify(selection.key)}) and restore ` +
            `${field}${uid === undefined ? "" : ` (audio ID ${uid})`} to ${JSON.stringify(original)} manually.`
        );
    }
    if (writeError !== undefined) throw new Error(writeError);
}

for (const field of ["label", "enabled", "additionalLatency", "audio level", "source"]) {
    const change = selection?.changes.find((entry) => entry.field === field);
    (change ? test : test.skip)(`updates and restores decoder ${field}`, async () => {
        if (blocked) throw new Error("Further decoder writes were stopped after an earlier failure.");
        process.stderr.write(`Running decoder device write: ${field}\n`);
        try {
            await verifyChange(change);
        } catch (error) {
            blocked = true;
            throw error;
        }
    }, 120000);
}
