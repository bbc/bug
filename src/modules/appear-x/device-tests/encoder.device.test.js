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
const encoderStatusGet = require("../services/mpegencoderservicestatus-get");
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
const encoderServiceUpdate = require("@utils/mpegencoderservice-update");
const encoderOutputsUpdate = require("@utils/mpegencoderoutputs-update");
const { outputReferences, isReadOnly, variants } = require("./output-cases");

const host = process.env.APPEAR_X_TEST_HOST;
const token = process.env.APPEAR_X_TEST_TOKEN;
const discovery = JSON.parse(process.env.APPEAR_X_TEST_DISCOVERY);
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

let constraints;
let chassis;
let stored;
let list;
let services;
let original;
const responses = new Map();
const inputSlots = [];
const outputSlots = [];
const inputServices = [];
const outputs = [];
const encoderMethods = [
    "audioProfile/GetAudioProfiles",
    "videoProfile/GetVideoProfiles",
    "colorProfile/GetColorProfiles",
    "vancProfile/GetVancProfiles",
    "testGeneratorProfile/GetTestGeneratorProfiles",
    "coderService/GetCoderServices",
];
const collections = [
    ["mpegEncodeAudioProfiles", "audioProfile/GetAudioProfiles"],
    ["mpegEncodeVideoProfiles", "videoProfile/GetVideoProfiles"],
    ["mpegEncodeColorProfiles", "colorProfile/GetColorProfiles"],
    ["mpegEncodeVancProfiles", "vancProfile/GetVancProfiles"],
    ["mpegEncodeTestGeneratorProfiles", "testGeneratorProfile/GetTestGeneratorProfiles"],
    ["mpegEncoderServices", "coderService/GetCoderServices"],
];

beforeAll(async () => {
    constraints = await import("../utils/mpeg-video-constraints.mjs");
    chassis = await read("mmi/api/jsonrpc", "mmi:5.1/cards/GetChassisInfo");
    expect(Array.isArray(chassis?.data?.cards)).toBe(true);
    for (const card of chassis.data.cards) {
        expect(Array.isArray(card?.value?.features)).toBe(true);
        if (card.value.features.includes("ipinput") || card.value.features.includes("ipoutput")) {
            expect(Number.isInteger(card.value.slot)).toBe(true);
        }
    }

    stored = new Map([["chassisInfo", chassis.data]]);
    const ipCards = chassis.data.cards.filter(
        (card) => card.value.features.includes("ipinput") || card.value.features.includes("ipoutput")
    );
    const interfaceLists = await Promise.all(ipCards.map(async ({ value }) => {
        const slot = value.slot.toString(16);
        const result = await read(
            `board/${slot}/ui/firewall-gui/board/${slot}/api/jsonrpc`,
            "ipGateway:1.56/ipinterface/GetIpInterfaces"
        );
        expect(Array.isArray(result?.data)).toBe(true);
        return result.data;
    }));
    stored.set("ipInterfaces", interfaceLists.flat());
    mongoSingle.get.mockImplementation(async (key) => stored.get(key));
    mongoSingle.set.mockImplementation(async (key, value) => {
        stored.set(key, value);
        return true;
    });
    configGet.mockResolvedValue({ protectedServices: [] });

    await encoderTask({
        api: {
            runTaskExclusive: (task) => task(),
            refreshSession: async () => true,
            post: async ({ path, method, params }) => {
                const encoderMethod = method.startsWith("Xger:2.65/") && method.slice("Xger:2.65/".length);
                if (path === "mmi/service_encoderpool/api/jsonrpc" && encoderMethods.includes(encoderMethod)) {
                    const result = await read(path, method, params);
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

    services = stored.get("mpegEncoderServices");
    list = await encoderList();
    original = structuredClone([...stored.entries()]);
}, 180000);

function resetStored() {
    stored.clear();
    for (const [key, value] of structuredClone(original)) stored.set(key, value);
}

test("polls and caches encoder profiles, services and board data", () => {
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

});

for (const [collection, listProfiles, available] of [
    ["mpegEncodeAudioProfiles", audioProfilesList, discovery.audioProfiles],
    ["mpegEncodeVideoProfiles", videoProfilesList, discovery.videoProfiles],
    ["mpegEncodeColorProfiles", colorProfilesList, discovery.colorProfiles],
]) {
    (available ? test : test.skip)(`maps ${collection}`, async () => {
        const profiles = stored.get(collection);
        if (!profiles.length) throw new Error(`${collection} are no longer available.`);
        for (const profile of profiles) {
            expect(typeof profile?.key).toBe("string");
            expect(typeof profile?.value?.label).toBe("string");
        }
        const mapped = await listProfiles();
        expect(mapped).toHaveLength(profiles.length);
        for (const profile of profiles) {
            const item = mapped.find((entry) => entry.id === profile.key);
            expect(item?.label === profile.value.label).toBe(true);
        }
    });
}

test("summarises encoder service status", async () => {
    expect(list?.length).toBe(services.length);
    const enabled = services.filter((service) => service.value.enabled).length;
    const status = await statusCheckServices();
    if (services.length === 0) {
        expect(status).toEqual([]);
    } else {
        expect(status.key).toBe(enabled ? "servicesactive" : "servicestotal");
        expect(status.message).toBe(enabled ? `${enabled} service(s) enabled` : `${services.length} service(s) defined and idle`);
    }

});

(discovery.services ? test : test.skip)("maps encoder details, input sources, outputs and status", async () => {
    if (!services.length) throw new Error("Encoder services are no longer available.");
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
        const source = service.value.video.source;
        const connectors = ["SDI_1A", "SDI_1B", "SDI_1C", "SDI_1D", "SDI_2A", "SDI_2B", "SDI_2C", "SDI_2D"];
        const connectorIndex = Object.keys(source || {}).length === 1 ? connectors.indexOf(source?.sdi?.connectors) : -1;
        const inputKey = connectorIndex < 0 ? null : `${service.value.slot}:${connectorIndex}`;
        expect(listed.connectorIndex).toBe(connectorIndex < 0 ? null : connectorIndex);
        expect(listed.inputServiceKey).toBe(inputKey);
        const input = inputKey === null ? null : inputServices.find((entry) => entry.value.name === inputKey);
        const sourceKeys = input ? input.value.sources.map((source) => source.key) : [];
        expect(detail.outputsKnown).toBe(sourceKeys.length > 0);
        expect(listed.outputsKnown).toBe(detail.outputsKnown);
        expect(detail.inputServiceKeys).toEqual(sourceKeys);
        const matchingOutputs = outputs.filter((output) =>
            outputReferences(output).some((reference) => sourceKeys.includes(reference))
        );
        expect(detail.outputs.map((output) => output.key)).toEqual(matchingOutputs.map((output) => output.key));
        for (const output of matchingOutputs) {
            expect(typeof output.key).toBe("string");
            expect(typeof output.value.enabled).toBe("boolean");
            const mapping = output.value.outputSettings;
            const whitelist = mapping?.tsWhitelistMode;
            const multiplex = whitelist?.dvbMode?.source?.multiplex;
            const udp = output.value.transportSettings?.udp;
            const redundancy = multiplex?.[0]?.service?.inputRedundancy;
            if (!udp || !Array.isArray(multiplex) || multiplex.length !== 1 ||
                !multiplex[0]?.service || (redundancy?.mode && redundancy.mode !== "Disabled") ||
                redundancy?.backups?.length) {
                expect(detail.editableOutputKeys).not.toContain(output.key);
            }
        }
        expect(listed.outputs?.length).toBe(matchingOutputs.filter((output) => output.value.enabled).length);
        const enabledOutputs = matchingOutputs.filter((item) => item.value.enabled);
        for (const [index, output] of enabledOutputs.entries()) {
            const udp = output.value.transportSettings?.udp;
            if (!udp) {
                const transport = Object.keys(output.value.transportSettings || {}).join(", ").toUpperCase() || "Unknown";
                expect(listed.outputs[index].interfaces).toEqual([]);
                expect(listed.outputs[index].label).toContain(transport);
            } else {
                const paths = udp.output?.single ? [udp.output.single] : [udp.output?.cloned?.a, udp.output?.cloned?.b];
                if (Object.keys(output.value.transportSettings).length === 1 &&
                    Object.keys(udp.output || {}).length === 1 && typeof udp.settings?.rtp === "boolean" &&
                    paths.every((path) => path?.destination?.address != null && path?.destination?.port != null)) {
                    expect(listed.outputs[index].interfaces).toEqual(paths.map((path) => ({
                        interfaceId: path.interfaceId,
                        interfaceName: stored.get("ipInterfaces").find(({ key }) => key === path.interfaceId)?.value?.name ?? null,
                        address: path.destination.address,
                        port: path.destination.port,
                    })));
                    expect(listed.outputs[index].isRtp).toBe(udp.settings.rtp);
                }
            }
        }
        const outputBlocks = (await encoderStatusGet("device-test", service.key)).filter((block) => block.label === "Output");
        if (!detail.outputsKnown) {
            expect(outputBlocks).toEqual([{ label: "Output", state: "inactive", items: ["Unavailable", "See Appear UI"] }]);
        } else {
            for (const [index, output] of matchingOutputs.entries()) {
                if (!output.value.transportSettings?.udp) {
                    expect(outputBlocks[index].state).toBe("inactive");
                    expect(outputBlocks[index].items).toContain(
                        Object.keys(output.value.transportSettings || {}).join(", ").toUpperCase() || "Unknown"
                    );
                } else {
                    const udp = output.value.transportSettings.udp;
                    const paths = udp.output?.single ? [udp.output.single] : [udp.output?.cloned?.a, udp.output?.cloned?.b];
                    if (Object.keys(output.value.transportSettings).length === 1 &&
                        Object.keys(udp.output || {}).length === 1 && typeof udp.settings?.rtp === "boolean" &&
                        paths.every((path) => path?.destination?.address != null && path?.destination?.port != null)) {
                        expect(outputBlocks[index].items).toEqual([
                            ...(paths.length === 1 ? [udp.settings.rtp ? "RTP" : "UDP"] : []),
                            ...paths.flatMap((path) => [path.destination.address, path.destination.port]),
                        ]);
                    }
                }
            }
        }
    }
}, 180000);

(discovery.matchedInputs ? test : test.skip)("maps encoder input sources", async () => {
    let matched = false;
    for (const service of services) {
        resetStored();
        const detail = await encoderGet(service.key, false);
        if (detail.inputServiceKeys.length) {
            matched = true;
            expect(detail.inputServiceKeys.every((key) => typeof key === "string" && key.length > 0)).toBe(true);
        }
    }
    if (!matched) throw new Error("Matching encoder input sources are no longer available.");
});

(discovery.testGeneratorConsumer ? test : test.skip)("maps the selected test generator profile", async () => {
    for (const service of services) {
        const id = service.value.testGenerator?.value?.profile?.id;
        if (!id) continue;
        resetStored();
        const detail = await encoderGet(service.key, false);
        if (detail.testGeneratorProfile) {
            expect(detail.testGeneratorProfile.key).toBe(id);
            return;
        }
    }
    throw new Error("A matching test generator profile is no longer available.");
});

for (const name of ["udpSingle", "udpCloned", "nonUdp", "dvb", "mpeg", "atsc", "spts", "raw", "blacklist", "dvbFirstServiceBackup"]) {
    (discovery.outputVariants[name] ? test : test.skip)(`maps ${name} output variants`, async () => {
        let matched = false;
        for (const service of services) {
            resetStored();
            const detail = await encoderGet(service.key, false);
            const sourceKeys = detail.inputServiceKeys;
            const expected = outputs.filter((output) =>
                outputReferences(output).some((reference) => sourceKeys.includes(reference)) &&
                variants(output, sourceKeys)[name]
            );
            const blocks = (await encoderStatusGet("device-test", service.key)).filter((block) => block.label === "Output");
            for (const output of expected) {
                matched = true;
                const index = detail.outputs.findIndex((item) => item.key === output.key);
                expect(index).toBeGreaterThanOrEqual(0);
                const udp = output.value.transportSettings?.udp;
                if (!udp) {
                    expect(blocks[index].state).toBe("inactive");
                    expect(blocks[index].items).toContain(
                        Object.keys(output.value.transportSettings || {}).join(", ").toUpperCase() || "Unknown"
                    );
                } else {
                    const paths = udp.output?.single ? [udp.output.single] : [udp.output?.cloned?.a, udp.output?.cloned?.b];
                    if (Object.keys(output.value.transportSettings).length === 1 &&
                        Object.keys(udp.output || {}).length === 1 && typeof udp.settings?.rtp === "boolean" &&
                        paths.every((path) => path?.destination?.address != null && path?.destination?.port != null)) {
                        expect(blocks[index].items).toEqual([
                            ...(paths.length === 1 ? [udp.settings.rtp ? "RTP" : "UDP"] : []),
                            ...paths.flatMap((path) => [path.destination.address, path.destination.port]),
                        ]);
                    }
                }
            }
        }
        if (!matched) throw new Error(`The ${name} output variant is no longer available.`);
    }, 180000);
}

(discovery.services ? test : test.skip)("saves encoder services without writing read-only outputs", async () => {
    if (!services.length) throw new Error("Encoder services are no longer available.");
    for (const service of services) {
        resetStored();
        const detail = await encoderGet(service.key, false);
        const readOnlyOutputs = detail.outputs.filter(isReadOnly);
        localdataGet.mockResolvedValue(structuredClone(detail));
        encoderOutputsUpdate.mockClear();
        expect(await encoderSave(service.key)).toBe(true);
        if (detail.outputsKnown) {
            expect(encoderOutputsUpdate).toHaveBeenCalledTimes(1);
            const updatedOutputs = encoderOutputsUpdate.mock.calls[0][0];
            for (const output of readOnlyOutputs) {
                expect(updatedOutputs.map((item) => item.key)).not.toContain(output.key);
            }
        } else {
            expect(encoderOutputsUpdate).not.toHaveBeenCalled();
        }
    }
}, 180000);

(discovery.unavailableMapping ? test : test.skip)("rejects saves with unavailable output mapping", async () => {
    for (const service of services) {
        resetStored();
        const detail = await encoderGet(service.key, false);
        if (detail.outputsKnown || !outputs.length) continue;
        const pending = structuredClone(detail);
        pending.outputs.push(structuredClone(outputs[0]));
        localdataGet.mockResolvedValue(pending);
        encoderServiceUpdate.mockClear();
        videoProfileUpdate.mockClear();
        encoderOutputsUpdate.mockClear();
        await expect(encoderSave(service.key)).rejects.toThrow("Output mapping");
        expect(encoderServiceUpdate).not.toHaveBeenCalled();
        expect(videoProfileUpdate).not.toHaveBeenCalled();
        expect(encoderOutputsUpdate).not.toHaveBeenCalled();
        return;
    }
    throw new Error("Unavailable output mapping is no longer present.");
});

for (const change of ["remove", "modify"]) {
    (discovery.readOnlyOutputs ? test : test.skip)(`rejects ${change} of a read-only output`, async () => {
        for (const service of services) {
            resetStored();
            const detail = await encoderGet(service.key, false);
            const readOnly = detail.outputs.find(isReadOnly);
            if (!readOnly) continue;
            const pending = structuredClone(detail);
            const index = pending.outputs.findIndex((output) => output.key === readOnly.key);
            if (change === "remove") pending.outputs.splice(index, 1);
            else pending.outputs[index].value.label = `${pending.outputs[index].value.label || ""}-changed`;
            localdataGet.mockResolvedValue(pending);
            encoderServiceUpdate.mockClear();
            videoProfileUpdate.mockClear();
            encoderOutputsUpdate.mockClear();
            await expect(encoderSave(service.key)).rejects.toThrow("read-only");
            expect(encoderServiceUpdate).not.toHaveBeenCalled();
            expect(videoProfileUpdate).not.toHaveBeenCalled();
            expect(encoderOutputsUpdate).not.toHaveBeenCalled();
            return;
        }
        throw new Error("A read-only output is no longer available.");
    });
}

for (const [name, operation] of [
    ["enable", (service) => encoderEnable(service.key)],
    ["disable", (service) => encoderDisable(service.key)],
    ["rename", (service) => encoderRename(service.key, service.value.label)],
    ["set video profile", (service) => encoderSetVideoProfile(service.key, service.value.video.profile.id)],
    ["set colour", (_service, detail) => videoSetColor(detail.videoProfile.key, detail.videoProfile.value.bitDepth, detail.videoProfile.value.resolution.chromaSampling)],
]) {
    (discovery.services ? test : test.skip)(`${name} encoder services`, async () => {
        if (!services.length) throw new Error("Encoder services are no longer available.");
        for (const service of services) {
            resetStored();
            const detail = await encoderGet(service.key, false);
            resetStored();
            expect(await operation(service, detail)).toBe(true);
        }
    }, 180000);
}

(discovery.cbrSetter ? test : test.skip)("sets CBR video bitrate", async () => {
    const { bitrateRange, validBitrate } = constraints;
    let exercised = false;
    for (const service of services) {
        resetStored();
        const detail = await encoderGet(service.key, false);
        const bitrate = getVideoBitrate(detail.videoProfile.value.bitrate);
        const range = bitrateRange(detail.videoProfile.value);
        const testBitrate = range && bitrate.value < range.max * 1000000 ? bitrate.value + 1 : bitrate.value - 1;
        const bitrateProfile = structuredClone(detail.videoProfile.value);
        if (bitrate.mode === "CBR") bitrateProfile.bitrate.cbr = testBitrate;
        if (bitrate.mode === "CBR" && validBitrate(bitrateProfile)) {
            resetStored();
            videoProfileUpdate.mockClear();
            expect(await videoSetBitrate(detail.videoProfile.key, testBitrate)).toBe(true);
            expect(videoProfileUpdate.mock.calls[0][0].value.bitrate.cbr).toBe(testBitrate);
            exercised = true;
        }
    }
    if (!exercised) throw new Error("A supported CBR profile is no longer available.");
});

(discovery.latencySetter ? test : test.skip)("sets video latency", async () => {
    const { bitrateRange, setLatency, validBitrate } = constraints;
    let exercised = false;
    for (const service of services) {
        resetStored();
        const detail = await encoderGet(service.key, false);
        const range = bitrateRange(detail.videoProfile.value);
        if (range) {
            const latencyProfile = structuredClone(detail.videoProfile.value);
            setLatency(latencyProfile, latencyProfile.latency);
            if (validBitrate(latencyProfile)) {
                resetStored();
                expect(await videoSetLatency(detail.videoProfile.key, latencyProfile.latency)).toBe(true);
                exercised = true;
            }
        }
    }
    if (!exercised) throw new Error("A supported latency profile is no longer available.");
});
