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

function outputReferences(output) {
    const mapping = output.value?.outputSettings;
    const whitelist = mapping?.tsWhitelistMode;
    const references = [];
    const add = (source) => {
        if (source?.source) references.push(source.source);
        if (Array.isArray(source?.inputRedundancy?.backups)) references.push(...source.inputRedundancy.backups);
    };

    add(mapping?.rawMode);
    add(mapping?.tsBlacklistMode);
    for (const source of mapping?.tsBlacklistMode?.externalPids || []) add(source);
    add(whitelist?.sptsMode?.source);
    for (const [mode, type] of [["dvbMode", "service"], ["mpegMode", "program"], ["atscMode", "channel"]]) {
        for (const entry of whitelist?.[mode]?.source?.multiplex || []) {
            add(entry[type]);
            add(entry.emm);
            add(entry.externalPid);
        }
    }
    return references;
}

test("reads encoder data for the worker and its consumers", async () => {
    const { bitrateRange, setLatency, validBitrate } = await import("../utils/mpeg-video-constraints.mjs");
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
    let readOnlySaveChecks = 0;
    let unavailableSaveChecks = 0;
    const sourceVariants = { sdi: 0, nonSdi: 0 };
    const outputVariants = { udpSingle: 0, udpCloned: 0, nonUdp: 0, dvb: 0, mpeg: 0, atsc: 0, spts: 0, raw: 0, blacklist: 0, dvbFirstServiceBackup: 0 };
    const observedSourceTypes = new Set();
    const observedTransports = new Set();
    const observedMappings = new Set();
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
        Object.keys(source || {}).forEach((type) => observedSourceTypes.add(type));
        const connectors = ["SDI_1A", "SDI_1B", "SDI_1C", "SDI_1D", "SDI_2A", "SDI_2B", "SDI_2C", "SDI_2D"];
        const connectorIndex = Object.keys(source || {}).length === 1 ? connectors.indexOf(source?.sdi?.connectors) : -1;
        const inputKey = connectorIndex < 0 ? null : `${service.value.slot}:${connectorIndex}`;
        if (source?.sdi) sourceVariants.sdi++;
        else sourceVariants.nonSdi++;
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
        const readOnlyOutputs = [];
        for (const output of matchingOutputs) {
            expect(typeof output.key).toBe("string");
            expect(typeof output.value.enabled).toBe("boolean");
            const mapping = output.value.outputSettings;
            const whitelist = mapping?.tsWhitelistMode;
            const multiplex = whitelist?.dvbMode?.source?.multiplex;
            const udp = output.value.transportSettings?.udp;
            Object.keys(output.value.transportSettings || {}).forEach((type) => observedTransports.add(type));
            Object.keys(mapping || {}).forEach((type) => {
                if (type === "tsWhitelistMode") {
                    Object.keys(whitelist || {}).forEach((mode) => observedMappings.add(`${type}/${mode}`));
                } else {
                    observedMappings.add(type);
                }
            });
            if (udp?.output?.single) outputVariants.udpSingle++;
            if (udp?.output?.cloned) outputVariants.udpCloned++;
            if (!udp) outputVariants.nonUdp++;
            if (whitelist?.dvbMode) outputVariants.dvb++;
            if (whitelist?.mpegMode) outputVariants.mpeg++;
            if (whitelist?.atscMode) outputVariants.atsc++;
            if (whitelist?.sptsMode) outputVariants.spts++;
            if (mapping?.rawMode) outputVariants.raw++;
            if (mapping?.tsBlacklistMode) outputVariants.blacklist++;
            const redundancy = multiplex?.[0]?.service?.inputRedundancy;
            if (redundancy?.backups?.some((key) => sourceKeys.includes(key))) outputVariants.dvbFirstServiceBackup++;
            if (!udp || !Array.isArray(multiplex) || multiplex.length !== 1 ||
                !multiplex[0]?.service || (redundancy?.mode && redundancy.mode !== "Disabled") ||
                redundancy?.backups?.length) {
                expect(detail.editableOutputKeys).not.toContain(output.key);
                readOnlyOutputs.push(output);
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
        matchedInputs += detail.inputServiceKeys.length;
        matchedOutputs += detail.outputs.length;
        if (detail.testGeneratorProfile) matchedTestGenerators++;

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
            if (outputs.length && unavailableSaveChecks === 0) {
                const pending = structuredClone(detail);
                pending.outputs.push(structuredClone(outputs[0]));
                localdataGet.mockResolvedValue(pending);
                encoderServiceUpdate.mockClear();
                videoProfileUpdate.mockClear();
                await expect(encoderSave(service.key)).rejects.toThrow("Output mapping");
                expect(encoderServiceUpdate).not.toHaveBeenCalled();
                expect(videoProfileUpdate).not.toHaveBeenCalled();
                expect(encoderOutputsUpdate).not.toHaveBeenCalled();
                unavailableSaveChecks++;
            }
        }
        if (readOnlyOutputs.length && readOnlySaveChecks === 0) {
            for (const change of ["remove", "modify"]) {
                const pending = structuredClone(detail);
                const index = pending.outputs.findIndex((output) => output.key === readOnlyOutputs[0].key);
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
            }
            readOnlySaveChecks++;
        }
        const range = bitrateRange(detail.videoProfile.value);
        const testBitrate = range && bitrate.value < range.max * 1000000 ? bitrate.value + 1 : bitrate.value - 1;
        const bitrateProfile = structuredClone(detail.videoProfile.value);
        if (bitrate.mode === "CBR") bitrateProfile.bitrate.cbr = testBitrate;
        if (bitrate.mode === "CBR" && validBitrate(bitrateProfile)) {
            cbrProfiles++;
            resetStored();
            videoProfileUpdate.mockClear();
            expect(await videoSetBitrate(detail.videoProfile.key, testBitrate)).toBe(true);
            expect(videoProfileUpdate.mock.calls[0][0].value.bitrate.cbr).toBe(testBitrate);
        }
        for (const operation of [
            () => encoderEnable(service.key),
            () => encoderDisable(service.key),
            () => encoderRename(service.key, service.value.label),
            () => encoderSetVideoProfile(service.key, service.value.video.profile.id),
            () => videoSetColor(detail.videoProfile.key, detail.videoProfile.value.bitDepth, detail.videoProfile.value.resolution.chromaSampling),
        ]) {
            resetStored();
            expect(await operation()).toBe(true);
        }
        if (range) {
            const latencyProfile = structuredClone(detail.videoProfile.value);
            setLatency(latencyProfile, latencyProfile.latency);
            if (validBitrate(latencyProfile)) {
                resetStored();
                expect(await videoSetLatency(detail.videoProfile.key, latencyProfile.latency)).toBe(true);
            }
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
    console.log(`source variants checked: ${JSON.stringify(sourceVariants)}; matched output variants: ${JSON.stringify(outputVariants)}`);
    console.log(
        `observed source types: ${[...observedSourceTypes].join(", ") || "none"}; ` +
        `matched transports: ${[...observedTransports].join(", ") || "none"}; ` +
        `matched mappings: ${[...observedMappings].join(", ") || "none"}`
    );
    const missingVariants = Object.entries({ ...sourceVariants, ...outputVariants })
        .filter(([, count]) => count === 0).map(([name]) => name);
    if (missingVariants.length) console.log(`variants not exercised: ${missingVariants.join(", ")}`);
    if (!readOnlySaveChecks) console.log("read-only output save protection not exercised");
    if (!unavailableSaveChecks) console.log("unavailable output mapping save protection not exercised");
}, 180000);
