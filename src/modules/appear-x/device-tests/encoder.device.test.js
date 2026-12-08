"use strict";

require("module-alias/register");

jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock("@core/config-get", () => jest.fn());
jest.mock("@services/localdata-get", () => jest.fn());
jest.mock("@services/localdata-revert", () => jest.fn().mockResolvedValue(true));
jest.mock("@utils/mpegencoderservice-update", () => jest.fn().mockResolvedValue(true));
jest.mock("@utils/mpegencodevideoprofile-update", () => jest.fn().mockResolvedValue(true));
jest.mock("@utils/mpegencodertestgeneratorprofile-update", () => jest.fn().mockResolvedValue(true));
jest.mock("@utils/mpegencoderoutputs-update", () => jest.fn().mockResolvedValue([]));
jest.mock("@utils/dbitem-update", () => jest.fn().mockResolvedValue(true));
jest.mock("@utils/dbitem-delete", () => jest.fn().mockResolvedValue(true));

const AppearXAPI = require("../utils/appearx-api");
const encoderTask = require("../workers/tasks/mpegencode");
const audioProfilesList = require("../services/mpegencodeaudioprofile-list");
const videoProfilesList = require("../services/mpegencodevideoprofile-list");
const colorProfilesList = require("../services/mpegencodecolorprofile-list");
const encoderList = require("../services/mpegencoderservice-list");
const encoderGet = require("../services/mpegencoderservice-get");
const encoderEnable = require("../services/mpegencoderservice-enable");
const encoderDisable = require("../services/mpegencoderservice-disable");
const encoderRename = require("../services/mpegencoderservice-rename");
const encoderSetVideoProfile = require("../services/mpegencoderservice-setvideoprofile");
const videoSetBitrate = require("../services/mpegencodevideoprofile-setbitrate");
const videoSetColor = require("../services/mpegencodevideoprofile-setcolor");
const videoSetLatency = require("../services/mpegencodevideoprofile-setlatency");
const encoderSave = require("../services/mpegencoderservice-save");
const statusCheckServices = require("../services/status-checkservices");
const mongoSingle = require("@core/mongo-single");
const configGet = require("@core/config-get");
const localdataGet = require("@services/localdata-get");
const getVideoBitrate = require("@utils/mpegencodevideobitrate-get");
const videoProfileUpdate = require("@utils/mpegencodevideoprofile-update");

const host = process.env.APPEAR_X_TEST_HOST;
const token = process.env.APPEAR_X_TEST_TOKEN;
delete process.env.APPEAR_X_TEST_HOST;
delete process.env.APPEAR_X_TEST_TOKEN;
if (!host || !token) throw new Error("Device test session is unavailable.");

const api = new AppearXAPI({ host });
api.token = token;

async function read(path, method, params = {}) {
    try {
        return await api.post({ path, method, params });
    } catch (error) {
        throw new Error(`${method} at /${path}: ${error.message.split(token).join("[redacted]")}`);
    }
}

test("reads encoder data for the worker and its consumers", async () => {
    const chassis = await read("mmi/api/jsonrpc", "mmi:5.1/cards/GetChassisInfo");
    expect(Array.isArray(chassis?.data?.cards)).toBe(true);
    for (const card of chassis.data.cards) {
        expect(Array.isArray(card?.value?.features)).toBe(true);
        if (card.value.features.includes("ipinput") || card.value.features.includes("ipoutput")) {
            expect(Number.isInteger(card.value.slot)).toBe(true);
        }
    }

    const stored = new Map([["chassisInfo", chassis.data]]);
    mongoSingle.get.mockImplementation(async (key) => stored.get(key));
    mongoSingle.set.mockImplementation(async (key, value) => {
        stored.set(key, value);
        return true;
    });
    configGet.mockResolvedValue({ protectedServices: [] });

    const encoderMethods = [
        "audioProfile/GetAudioProfiles",
        "videoProfile/GetVideoProfiles",
        "colorProfile/GetColorProfiles",
        "vancProfile/GetVancProfiles",
        "testGeneratorProfile/GetTestGeneratorProfiles",
        "coderService/GetCoderServices",
    ];
    const responses = new Map();
    const inputSlots = [];
    const outputSlots = [];
    const inputServices = [];
    const outputs = [];
    await encoderTask({
        api: {
            runTaskExclusive: (task) => task(),
            refreshSession: async () => true,
            post: async ({ path, method, params }) => {
                const encoderMethod = method === "Xger:2.62/videoProfile/GetVideoProfiles"
                    ? "videoProfile/GetVideoProfiles"
                    : method.startsWith("Xger:2.31/") && method.slice("Xger:2.31/".length);
                if (path === "mmi/service_encoderpool/api/jsonrpc" && encoderMethods.includes(encoderMethod)) {
                    const result = await read(path, `Xger:2.62/${encoderMethod}`, params);
                    expect(result && Object.hasOwn(result, "data")).toBe(true);
                    if (encoderMethod !== "vancProfile/GetVancProfiles") expect(Array.isArray(result.data)).toBe(true);
                    responses.set(encoderMethod, result.data);
                    return result;
                }

                const match = /^board\/(\d+)\/api\/jsonrpc$/.exec(path);
                if (match && method === "board:4.0/services/GetInputServices") {
                    inputSlots.push(Number(match[1]));
                    const result = await read(path, method, params);
                    expect(Array.isArray(result?.data)).toBe(true);
                    for (const entry of result.data) expect(typeof entry?.value?.name).toBe("string");
                    inputServices.push(...result.data);
                    return result;
                }
                if (match && method === "ipGateway:1.31/output/GetOutputs") {
                    const slotNumber = Number(match[1]);
                    outputSlots.push(slotNumber);
                    const slot = slotNumber.toString(16);
                    const result = await read(
                        `board/${slot}/ui/firewall-gui/board/${slot}/api/jsonrpc`,
                        "ipGateway:1.56/output/GetOutputs",
                        params
                    );
                    expect(Array.isArray(result?.data)).toBe(true);
                    outputs.push(...result.data.map((output) => ({ ...output, slot: slotNumber })));
                    return result;
                }
                throw new Error(`Unexpected encoder worker request: ${method} at /${path}`);
            },
        },
        mongoSingle,
    });

    const collections = [
        ["mpegEncodeAudioProfiles", "audioProfile/GetAudioProfiles"],
        ["mpegEncodeVideoProfiles", "videoProfile/GetVideoProfiles"],
        ["mpegEncodeColorProfiles", "colorProfile/GetColorProfiles"],
        ["mpegEncodeVancProfiles", "vancProfile/GetVancProfiles"],
        ["mpegEncodeTestGeneratorProfiles", "testGeneratorProfile/GetTestGeneratorProfiles"],
        ["mpegEncoderServices", "coderService/GetCoderServices"],
    ];
    for (const [collection, method] of collections) {
        expect(responses.has(method)).toBe(true);
        expect(stored.get(collection) === responses.get(method)).toBe(true);
    }
    const ipCards = chassis.data.cards.filter(
        (card) => card.value.features.includes("ipinput") || card.value.features.includes("ipoutput")
    );
    expect(inputSlots).toEqual(ipCards.map((card) => card.value.slot));
    expect(outputSlots).toEqual(ipCards.map((card) => card.value.slot));
    expect(stored.get("mpegInputServices")?.length).toBe(inputServices.length);
    expect(stored.get("mpegIpOutputs")?.length).toBe(outputs.length);
    inputServices.forEach((entry, index) => {
        expect(stored.get("mpegInputServices")[index] === entry).toBe(true);
    });
    outputs.forEach((entry, index) => {
        expect(stored.get("mpegIpOutputs")[index]?.key === entry.key).toBe(true);
        expect(stored.get("mpegIpOutputs")[index]?.slot === entry.slot).toBe(true);
    });

    for (const [collection, list] of [
        ["mpegEncodeAudioProfiles", audioProfilesList],
        ["mpegEncodeVideoProfiles", videoProfilesList],
        ["mpegEncodeColorProfiles", colorProfilesList],
    ]) {
        const profiles = stored.get(collection);
        for (const profile of profiles) {
            expect(typeof profile?.key).toBe("string");
            expect(typeof profile?.value?.label).toBe("string");
        }
        const mapped = await list();
        expect(mapped).toHaveLength(profiles.length);
        for (const profile of profiles) {
            const item = mapped.find((entry) => entry.id === profile.key);
            expect(item?.label === profile.value.label).toBe(true);
        }
    }

    const services = stored.get("mpegEncoderServices");
    const list = await encoderList();
    expect(list?.length).toBe(services.length);
    const enabled = services.filter((service) => service.value.enabled).length;
    const status = await statusCheckServices();
    if (services.length === 0) {
        expect(status).toEqual([]);
    } else {
        expect(status.key).toBe(enabled ? "servicesactive" : "servicestotal");
        expect(status.message).toBe(enabled ? `${enabled} service(s) enabled` : `${services.length} service(s) defined and idle`);
    }

    const original = structuredClone([...stored.entries()]);
    const resetStored = () => {
        stored.clear();
        for (const [key, value] of structuredClone(original)) stored.set(key, value);
    };
    let matchedInputs = 0;
    let matchedOutputs = 0;
    let matchedTestGenerators = 0;
    let cbrProfiles = 0;
    for (const service of services) {
        expect(typeof service?.key).toBe("string");
        expect(typeof service?.value?.label).toBe("string");
        expect(typeof service?.value?.enabled).toBe("boolean");
        expect(Number.isInteger(service?.value?.slot)).toBe(true);
        expect(Array.isArray(service?.value?.audios)).toBe(true);
        expect(typeof service?.value?.video?.profile?.id).toBe("string");

        resetStored();
        const detail = await encoderGet(service.key, false);
        const listed = list.find((entry) => entry.id === service.key);
        expect(listed?.label === service.value.label).toBe(true);
        expect(listed?.enabled === service.value.enabled).toBe(true);
        expect(listed?.videoProfileId === service.value.video.profile.id).toBe(true);
        expect(detail.encoderService?.key === service.key).toBe(true);
        expect(detail.videoProfile?.key === service.value.video.profile.id).toBe(true);
        const bitrate = getVideoBitrate(detail.videoProfile.value.bitrate);
        expect(listed.videoProfile?.bitrate).toBe(bitrate.value);
        expect(listed.videoProfile?.bitrateMode).toBe(bitrate.mode);
        expect(Number.isInteger(detail.videoProfile.value.bitDepth)).toBe(true);
        expect(typeof detail.videoProfile.value.latency).toBe("string");
        expect(typeof detail.videoProfile.value.resolution?.chromaSampling).toBe("string");
        expect(typeof detail.videoProfile.value.resolution?.vertical).toBe("string");
        expect(typeof detail.videoProfile.value.resolution?.fps).toBe("string");
        const input = inputServices.find((entry) => entry.value.name === listed.inputServiceKey);
        const sourceKeys = input ? input.value.sources.map((source) => source.key) : [];
        expect(detail.inputServiceKeys).toEqual(sourceKeys);
        const matchingOutputs = outputs.filter((output) => {
            const multiplex = output.value?.outputSettings?.tsWhitelistMode?.dvbMode?.source?.multiplex;
            return Array.isArray(multiplex) && multiplex.some((entry) => sourceKeys.includes(entry?.service?.source));
        });
        expect(detail.outputs.map((output) => output.key)).toEqual(matchingOutputs.map((output) => output.key));
        for (const output of matchingOutputs) {
            expect(typeof output.key).toBe("string");
            expect(typeof output.value.enabled).toBe("boolean");
        }
        expect(listed.outputs?.length).toBe(matchingOutputs.filter((output) => output.value.enabled).length);
        matchedInputs += detail.inputServiceKeys.length;
        matchedOutputs += detail.outputs.length;
        if (detail.testGeneratorProfile) matchedTestGenerators++;

        localdataGet.mockResolvedValue(structuredClone(detail));
        expect(await encoderSave(service.key)).toBe(true);
        if (bitrate.mode === "CBR") {
            cbrProfiles++;
            resetStored();
            videoProfileUpdate.mockClear();
            expect(await videoSetBitrate(detail.videoProfile.key, bitrate.value + 1)).toBe(true);
            expect(videoProfileUpdate.mock.calls[0][0].value.bitrate.cbr).toBe(bitrate.value + 1);
        }
        for (const operation of [
            () => encoderEnable(service.key),
            () => encoderDisable(service.key),
            () => encoderRename(service.key, service.value.label),
            () => encoderSetVideoProfile(service.key, service.value.video.profile.id),
            () => videoSetColor(detail.videoProfile.key, detail.videoProfile.value.bitDepth, detail.videoProfile.value.resolution.chromaSampling),
            () => videoSetLatency(detail.videoProfile.key, detail.videoProfile.value.latency),
        ]) {
            resetStored();
            expect(await operation()).toBe(true);
        }
    }

    console.log(
        `encoder services: ${services.length}, matching input sources: ${matchedInputs}, matching outputs: ${matchedOutputs}` +
            `${services.length === 0 ? "; encoder consumers not exercised" : ""}` +
            `${ipCards.length === 0 ? "; board input services and IP outputs not exercised" : ""}` +
            `${services.length > 0 && matchedInputs === 0 ? "; input source matching not exercised" : ""}` +
            `${services.length > 0 && matchedOutputs === 0 ? "; output matching not exercised" : ""}` +
            `${cbrProfiles === 0 ? "; CBR bitrate setter not exercised" : ""}` +
            `${matchedTestGenerators === 0 ? "; test generator profile consumer not exercised" : ""}` +
            `${stored.get("mpegEncodeAudioProfiles").length === 0 ? "; audio profiles not exercised" : ""}` +
            `${stored.get("mpegEncodeVideoProfiles").length === 0 ? "; video profiles not exercised" : ""}` +
            `${stored.get("mpegEncodeColorProfiles").length === 0 ? "; color profiles not exercised" : ""}`
    );
}, 180000);
