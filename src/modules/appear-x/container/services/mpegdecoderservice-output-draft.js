"use strict";

const { isDeepStrictEqual } = require("node:util");
const configGet = require("@core/config-get");
const store = require("@services/mpegdecoderservice-draft-store");
const outputGet = require("@services/mpegdecoderservice-output-get");
const updateDecoderService = require("@utils/mpegdecoderservice-update");
const logger = require("@core/logger")(module);

const isObject = (value) => value && typeof value === "object" && !Array.isArray(value);
const optional = (value) => (isObject(value) ? (value.value ?? null) : undefined);
const wrap = (value) => (value === null ? {} : { value });
const fieldValue = (service, field) => (field === "videoProfile" ? service.video?.profile : service[field]);

const profileLists = {
    videoProfile: ["videoProfiles", "videoProfile/GetVideoProfiles"],
    color: ["colorProfiles", "colorProfile/GetColorProfiles"],
    testGenerator: ["testProfiles", "testGeneratorProfile/GetTestGeneratorProfiles"],
};

function findProfile(profiles, field, id) {
    const profile = Array.isArray(profiles) && profiles.find((entry) => entry?.key === id)?.value;
    if (!profile || (field === "videoProfile" && profile.profileType !== "DECODER")) {
        throw new Error("The selected decoder profile is unavailable");
    }
    return profile;
}

function selectProfile(field, id, reference, profiles) {
    if (typeof id !== "string" || !id.trim()) throw new Error("Invalid decoder profile");
    if (reference && (typeof reference.id !== "string" || optional(reference.cpy) !== null)) {
        throw new Error("This decoder profile configuration must be edited in the Appear UI");
    }
    findProfile(profiles, field, id);
    return { ...reference, id, cpy: {} };
}

function updateField(service, field, value, current) {
    switch (field) {
        case "enabled":
            if (typeof value !== "boolean" || typeof current !== "boolean") throw new Error("Invalid enabled setting");
            return value;
        case "label":
            if (typeof value !== "string" || !value.trim() || typeof current !== "string") {
                throw new Error("Decoder label cannot be blank");
            }
            return value;
        case "videoProfile":
            if (!current) throw new Error("Decoder video profile is unavailable");
            return selectProfile(field, value, current, service.videoProfiles);
        case "color":
        case "testGenerator": {
            const component = optional(current);
            if (
                component === undefined ||
                (component !== null &&
                    (!isObject(component.profile) ||
                        (field === "testGenerator" && typeof component.enable !== "boolean")))
            ) {
                throw new Error("Decoder profile configuration is unavailable");
            }
            if (field === "testGenerator" && typeof value === "boolean") {
                if (!component || typeof component.enable !== "boolean") {
                    throw new Error("Select a test generator profile before overriding the output");
                }
                return wrap({ ...component, enable: value });
            }
            if (component && optional(component.profile.cpy) !== null) {
                throw new Error("This decoder profile configuration must be edited in the Appear UI");
            }
            if (!Array.isArray(service[profileLists[field][0]])) throw new Error("Decoder profiles are unavailable");
            if (value === "") return {};
            const profile = selectProfile(field, value, component?.profile, service[profileLists[field][0]]);
            return wrap({ ...(field === "testGenerator" ? { enable: false } : {}), ...component, profile });
        }
        case "signalLoss":
            if (
                !["BLACK_FRAME", "FREEZE_FRAME", "COLOR_BAR", "SYNC_LOSS", "TEST_GENERATOR"].includes(value) ||
                typeof current !== "string"
            )
                throw new Error("Invalid signal loss setting");
            return value;
        case "lock": {
            if (
                !["SOURCE", "GENLOCK", "VIDEOALIGNMENT", "VIDEOALIGNMENT_AND_GENLOCK"].includes(value) ||
                [current?.source, current?.genlock, current?.videoAlignment].some(
                    (item) => optional(item) === undefined
                )
            ) {
                throw new Error("Invalid reference clock mode");
            }
            const genlock = value === "GENLOCK" || value === "VIDEOALIGNMENT_AND_GENLOCK";
            const alignment = value === "VIDEOALIGNMENT" || value === "VIDEOALIGNMENT_AND_GENLOCK";
            return {
                ...current,
                source: value === "SOURCE" ? { value: true } : {},
                genlock: genlock ? wrap(optional(service.lock?.genlock) ?? { offset: 0 }) : {},
                videoAlignment: alignment
                    ? wrap(optional(service.lock?.videoAlignment) ?? { index: 0, alignmentLeader: {} })
                    : {},
            };
        }
        case "additionalLatency":
            if (
                optional(current) === undefined ||
                (value !== null && (!Number.isInteger(value) || value < -200 || value > 100))
            ) {
                throw new Error("Enter a latency adjustment from -200 to 100 ms");
            }
            return wrap(value);
        default:
            throw new Error("Invalid decoder output setting");
    }
}

function checkTestProfile(service, values, profiles) {
    if (!Object.hasOwn(values, "testGenerator") && values.signalLoss !== "TEST_GENERATOR") return;
    const testGenerator = optional(values.testGenerator ?? service.testGenerator);
    const signalLoss = values.signalLoss ?? service.signalLoss;
    if (!testGenerator && signalLoss === "TEST_GENERATOR") {
        throw new Error("Select a test generator profile before using it for signal loss");
    }
    if (testGenerator && (signalLoss === "TEST_GENERATOR" || testGenerator.enable)) {
        findProfile(profiles, "testGenerator", testGenerator.profile?.id);
    }
}

const stage = async (serviceId, field, value) => {
    try {
        const config = await configGet();
        if (!config || (config.protectedServices != null && !Array.isArray(config.protectedServices))) {
            throw new Error("Service protection data is unavailable");
        }
        if (config.protectedServices?.includes(serviceId)) throw new Error("Decoder service is protected");
        const [service, draft] = await Promise.all([outputGet(serviceId), store.get(serviceId)]);
        const existing = draft?.output;
        if (!service.video?.destination?.sdi) throw new Error("Only SDI decoder output can be edited in BUG");
        const original = { ...existing?.original };
        const values = { ...existing?.values };
        const current = fieldValue(service, field);
        if (Object.hasOwn(original, field) && !isDeepStrictEqual(original[field], current)) {
            throw new Error("Decoder output changed; cancel pending changes and refresh");
        }
        const next = updateField(service, field, value, values[field] ?? current);
        if (isDeepStrictEqual(next, current)) {
            delete values[field];
            delete original[field];
        } else {
            original[field] = current;
            values[field] = next;
        }
        checkTestProfile(service, values, service.testProfiles);
        await store.setPart(serviceId, "output", Object.keys(values).length ? { original, values } : null, existing);
    } catch (error) {
        logger.error(`Failed to stage decoder output for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};

const save = async (serviceId) => {
    let writeAttempted = false;
    try {
        const draft = (await store.get(serviceId))?.output;
        if (!draft) throw new Error("No pending decoder output changes");
        const { original, values } = draft;
        const fields = Object.keys(values);
        const { videoProfile, ...settings } = values;
        await updateDecoderService(
            serviceId,
            (service, profiles) => {
                if (
                    !service.video?.destination?.sdi ||
                    fields.some((field) => !isDeepStrictEqual(fieldValue(service, field), original[field]))
                ) {
                    throw new Error("Decoder output changed; cancel pending changes and refresh");
                }
                checkTestProfile(service, values, profiles.testGenerator);
                if (settings.color?.value) findProfile(profiles.color, "color", settings.color.value.profile.id);
                if (settings.testGenerator?.value) {
                    findProfile(profiles.testGenerator, "testGenerator", settings.testGenerator.value.profile.id);
                }
                if (videoProfile) {
                    const profile = findProfile(profiles.videoProfile, "videoProfile", videoProfile.id);
                    if (
                        profile.latency !== "NORMAL" &&
                        service.audios?.some(({ main, backup }) =>
                            [main, backup?.value].some((audio) => audio?.lipSyncAdjustment?.value < 0)
                        )
                    ) {
                        throw new Error("The selected video profile does not support negative lip-sync adjustments");
                    }
                }
                writeAttempted = true;
                return {
                    ...service,
                    ...settings,
                    ...(videoProfile && { video: { ...service.video, profile: videoProfile } }),
                };
            },
            {
                requireUnprotected: true,
                prepare: async (api) => {
                    const needed = [
                        ...(videoProfile ? ["videoProfile"] : []),
                        ...(settings.color?.value ? ["color"] : []),
                        ...(settings.testGenerator?.value || settings.signalLoss === "TEST_GENERATOR"
                            ? ["testGenerator"]
                            : []),
                    ];
                    const profiles = {};
                    for (const field of needed) {
                        const result = await api.post({
                            path: "mmi/service_decoderpool/api/jsonrpc",
                            method: `Xger:2.65/${profileLists[field][1]}`,
                        });
                        if (!Array.isArray(result?.data)) throw new Error("Decoder profiles are unavailable");
                        profiles[field] = result.data;
                    }
                    return profiles;
                },
                verify: (service) =>
                    fields.every((field) => isDeepStrictEqual(fieldValue(service, field), values[field])),
            }
        );
        await store.setPart(serviceId, "output", null, draft);
    } catch (error) {
        logger.error(`Failed to save decoder output for ${serviceId}: ${error?.stack || error?.message || error}`);
        if (writeAttempted) {
            throw new Error(`Decoder output may have been updated; check the device before retrying: ${error.message}`);
        }
        throw error;
    }
};

module.exports = { stage, save };
