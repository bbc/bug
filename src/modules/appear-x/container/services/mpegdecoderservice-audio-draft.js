"use strict";

const { isDeepStrictEqual } = require("node:util");
const configGet = require("@core/config-get");
const draftStore = require("@services/mpegdecoderservice-draft-store");
const audioGet = require("@services/mpegdecoderservice-audio-get");
const updateDecoderService = require("@utils/mpegdecoderservice-update");
const audioModes = require("@utils/mpegdecoder-audio-modes.json");
const logger = require("@core/logger")(module);

const get = async (serviceId) => (await draftStore.get(serviceId))?.audio ?? null;

const requireUnprotected = async (serviceId) => {
    const config = await configGet();
    if (!config || (config.protectedServices != null && !Array.isArray(config.protectedServices))) {
        throw new Error("Service protection data is unavailable");
    }
    if (config.protectedServices?.includes(serviceId)) throw new Error("Decoder service is protected");
};

const getUsedChannels = (audios, excludedUid) => {
    const modes = {
        MONO: 1, DUALMONO: 2, STEREO: 2, SURROUND_31: 4, SURROUND_51: 6,
        SURROUND_71: 8, SURROUND_514: 10, SURROUND_714: 12, SURROUND_916: 16
    };
    const usedChannels = new Set();
    for (const audio of audios) {
        if (!audio?.main) throw new Error("Existing decoder audio is unavailable");
        for (const component of [
            excludedUid !== undefined && audio.main.uid === excludedUid ? null : audio.main,
            audio.backup?.value,
        ].filter(Boolean)) {
            const embedded = component.destination?.embedded;
            const channels = embedded?.channels?.channels;
            const count = modes[embedded?.channelMode?.value];
            if (!Number.isSafeInteger(component.uid) || !count || typeof embedded?.channels?.isCustom !== "boolean" ||
                !Array.isArray(channels) || !channels.length ||
                channels.some((item) => !Number.isInteger(item?.channel) || item.channel < 1 ||
                    item.channel > 16 || item.audioEssenceId?.value)) {
                throw new Error("Cannot determine available decoder audio destinations");
            }
            if (embedded.channels.isCustom) {
                if (channels.length !== count) throw new Error("Cannot determine custom audio destinations");
                channels.forEach((item) => { usedChannels.add(item.channel) });
            } else {
                if ((channels.length !== 1 && channels.length !== count) ||
                    channels.some((item, index) => item.channel !== channels[0].channel + index) ||
                    channels[0].channel + count > 17) {
                    throw new Error("Cannot determine available decoder audio destinations");
                }
                for (let channel = channels[0].channel; channel < channels[0].channel + count; channel++) {
                    usedChannels.add(channel);
                }
            }
        }
    }
    return usedChannels;
};

const availableStarts = (audios, uid, mode) => {
    const usedChannels = getUsedChannels(audios, uid);
    return audioModes[mode].starts.filter((start) =>
        Array.from({ length: audioModes[mode].count }, (_, index) => start + index)
            .every((channel) => !usedChannels.has(channel))
    );
};

const addAudio = (audios, original) => {
    if (audios.length >= 8) throw new Error("A decoder can have at most 8 audio entries");
    const usedChannels = getUsedChannels(audios);
    const uids = [...original, ...audios].flatMap((audio) => [audio?.main?.uid, audio?.backup?.value?.uid])
        .filter(Number.isSafeInteger);
    const channel = Array.from({ length: 8 }, (_, index) => index * 2 + 1)
        .find((first) => !usedChannels.has(first) && !usedChannels.has(first + 1));
    if (!channel) throw new Error("No embedded audio channel pair is available");
    const uid = Math.max(0, ...uids) + 1;
    if (!Number.isSafeInteger(uid)) throw new Error("No decoder audio ID is available");
    return {
        main: {
            uid,
            source: { ts: { componentPriorityList: [], dolbyAudio: { depdec: {}, ddppdec: {} }, s302mPayload: {} } },
            numAuPerPes: {},
            lipSyncAdjustment: {},
            latencyAdjustment: {},
            levelAdjustment: {},
            loudness: {},
            passthrough: false,
            profile: { id: {}, cpy: {} },
            destination: {
                embedded: {
                    codec: { value: "PCM" },
                    channels: {
                        channels: [{ channel, audioEssenceId: {} }, { channel: channel + 1, audioEssenceId: {} }],
                        isCustom: false,
                    },
                    depdec: {},
                    channelMode: { value: "STEREO" },
                    channelMapping: {},
                    componentPriorityList: {},
                },
            },
        },
        backup: {},
    };
};

const updateAudio = (audios, uid, field, value, videoLatency) => {
    const matches = audios.filter((audio) => audio?.main?.uid === uid);
    if (!Number.isSafeInteger(uid) || matches.length !== 1) throw new Error("Decoder audio is unavailable or ambiguous");
    const component = matches[0].main;
    const embedded = component.destination?.embedded;
    if (!component.source?.ts || !embedded || embedded.codec?.value !== "PCM") {
        throw new Error("This decoder audio configuration must be edited in the Appear UI");
    }

    if (field === "channelMode" || field === "destination") {
        const channels = embedded.channels;
        const currentMode = embedded.channelMode?.value;
        if (!Object.hasOwn(audioModes, currentMode) || channels?.isCustom !== false ||
            !Array.isArray(channels.channels) || channels.channels.length !== audioModes[currentMode].count ||
            channels.channels.some((item, index) =>
                !Number.isInteger(item?.channel) || item.channel !== channels.channels[0].channel + index ||
                item.audioEssenceId?.value
            )) {
            throw new Error("This audio mapping must be edited in the Appear UI");
        }
        const mode = field === "channelMode" ? value : currentMode;
        if (typeof mode !== "string" || !Object.hasOwn(audioModes, mode)) throw new Error("Invalid audio channel mode");
        const starts = availableStarts(audios, uid, mode);
        const currentStart = channels.channels[0].channel;
        const start = field === "destination"
            ? value
            : starts.includes(currentStart) ? currentStart : starts[0];
        if (!Number.isInteger(start) || !starts.includes(start)) {
            throw new Error(field === "destination"
                ? "The selected embedded audio destination is unavailable or in use"
                : "No compatible free embedded audio destination is available");
        }
        embedded.channelMode = { value: mode };
        embedded.channels = {
            ...channels,
            channels: Array.from({ length: audioModes[mode].count }, (_, index) => ({
                ...(channels.channels[index] ?? { audioEssenceId: {} }), channel: start + index,
            })),
        };
        return;
    }

    if (field === "levelAdjustment") {
        if (component.passthrough && !component.profile?.id?.value) {
            throw new Error("Audio level adjustment is unavailable for passthrough");
        }
        if (value !== null && (!Number.isInteger(value) || (value !== -200 && (value < -20 || value > 20)))) {
            throw new Error("Audio level must be -200 or between -20 and 20 dB");
        }
    } else if (field === "lipSyncAdjustment") {
        if (!["NORMAL", "LOW", "ULL"].includes(videoLatency)) throw new Error("Decoder latency is unavailable");
        const min = videoLatency === "NORMAL" ? -150 : 0;
        if (value !== null && (!Number.isInteger(value) || value < min || value > 500)) {
            throw new Error(`Lip sync adjustment must be between ${min} and 500 ms`);
        }
    } else {
        throw new Error("Invalid decoder audio setting");
    }
    if (!component[field] || typeof component[field] !== "object" || Array.isArray(component[field])) {
        throw new Error("This audio setting is unavailable");
    }
    component[field] = value === null ? {} : { value };
};

const stage = async (serviceId, action, uid, field, value) => {
    try {
        await requireUnprotected(serviceId);
        const [current, existing] = await Promise.all([audioGet(serviceId), get(serviceId)]);
        if (existing && !isDeepStrictEqual(current.audios, existing.original)) {
            throw new Error("Decoder audio changed; cancel pending changes and refresh");
        }
        const original = existing?.original ?? current.audios;
        const audios = structuredClone(existing?.audios ?? current.audios);
        if (action === "add") {
            audios.push(addAudio(audios, original));
        } else if (action === "remove") {
            const matches = audios.filter((audio) => audio?.main?.uid === uid);
            if (!Number.isSafeInteger(uid) || matches.length !== 1) throw new Error("Decoder audio is unavailable or ambiguous");
            audios.splice(audios.indexOf(matches[0]), 1);
        } else if (action === "update") {
            updateAudio(audios, uid, field, value, current.videoLatency);
        } else {
            throw new Error("Invalid decoder audio action");
        }
        if (isDeepStrictEqual(audios, original)) {
            if (existing) await draftStore.setPart(serviceId, "audio", null, existing);
            return null;
        }
        const draft = { original, audios };
        await draftStore.setPart(serviceId, "audio", draft);
        return draft;
    } catch (error) {
        logger.error(`Failed to stage decoder audio for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};

const save = async (serviceId) => {
    let writeAttempted = false;
    try {
        await requireUnprotected(serviceId);
        const draft = await get(serviceId);
        if (!draft) throw new Error("No pending decoder audio changes");
        const added = draft.audios.filter((audio) =>
            !draft.original.some((original) => original?.main?.uid === audio?.main?.uid)
        );
        if (added.some((audio) => {
            const embedded = audio.main?.destination?.embedded;
            const mode = embedded?.channelMode?.value;
            const channels = embedded?.channels;
            return !Object.hasOwn(audioModes, mode) || channels?.isCustom !== false ||
                channels.channels?.length !== audioModes[mode].count ||
                !audioModes[mode].starts.includes(channels.channels[0]?.channel) ||
                channels.channels.some((item, index) => item?.channel !== channels.channels[0].channel + index);
        })) {
            throw new Error("Pending decoder audio has an invalid channel mapping; cancel and add it again");
        }
        const fields = (audio) => ({
            mode: audio?.main?.destination?.embedded?.channelMode?.value ?? null,
            channels: audio?.main?.destination?.embedded?.channels?.channels?.map((channel) => channel.channel) ?? null,
            level: audio?.main?.levelAdjustment?.value ?? null,
            lipSync: audio?.main?.lipSyncAdjustment?.value ?? null,
        });
        const changedLipSync = draft.audios.some((audio) => {
            const original = draft.original.find((item) => item?.main?.uid === audio?.main?.uid);
            return fields(audio).lipSync !== null && fields(audio).lipSync !== fields(original).lipSync;
        });
        await updateDecoderService(serviceId, (value, profiles) => {
            if (!isDeepStrictEqual(value.audios, draft.original)) {
                throw new Error("Decoder audio changed; cancel pending changes and refresh");
            }
            if (changedLipSync) {
                const profile = value.video?.profile?.cpy?.value ??
                    profiles.find((item) => item.key === value.video?.profile?.id)?.value;
                if (!["NORMAL", "LOW", "ULL"].includes(profile?.latency)) throw new Error("Decoder latency is unavailable");
                const min = profile.latency === "NORMAL" ? -150 : 0;
                for (const audio of draft.audios) {
                    const original = draft.original.find((item) => item?.main?.uid === audio?.main?.uid);
                    const lipSync = fields(audio).lipSync;
                    if (lipSync !== null && lipSync !== fields(original).lipSync &&
                        (!Number.isInteger(lipSync) || lipSync < min || lipSync > 500)) {
                        throw new Error(`Lip sync adjustment must be between ${min} and 500 ms`);
                    }
                }
            }
            writeAttempted = true;
            return { ...value, audios: draft.audios };
        }, {
            requireUnprotected: true,
            prepare: changedLipSync ? async (api) => {
                const result = await api.post({
                    path: "mmi/service_decoderpool/api/jsonrpc",
                    method: "Xger:2.65/videoProfile/GetVideoProfiles",
                });
                if (!Array.isArray(result?.data)) throw new Error("Decoder video profiles are unavailable");
                return result.data;
            } : undefined,
            verify: (value) => {
                if (!Array.isArray(value?.audios) || value.audios.length !== draft.audios.length) return false;
                const ids = (audios) => audios.map((audio) => audio?.main?.uid).sort();
                if (!isDeepStrictEqual(ids(value.audios), ids(draft.audios))) return false;
                return draft.audios.every((expected) => {
                    const actual = value.audios.find((audio) => audio?.main?.uid === expected.main.uid);
                    const original = draft.original.find((audio) => audio?.main?.uid === expected.main.uid);
                    if (!actual) return false;
                    const expectedFields = fields(expected);
                    const originalFields = fields(original);
                    const actualFields = fields(actual);
                    const mappingChanged = !original || expectedFields.mode !== originalFields.mode ||
                        !isDeepStrictEqual(expectedFields.channels, originalFields.channels);
                    if (mappingChanged && (!actual.main?.source?.ts ||
                        actual.main?.destination?.embedded?.codec?.value !== "PCM" ||
                        actual.main.destination.embedded.channels?.isCustom !== false)) return false;
                    return Object.keys(expectedFields).every((key) =>
                        original && isDeepStrictEqual(expectedFields[key], originalFields[key]) ||
                        isDeepStrictEqual(expectedFields[key], actualFields[key])
                    );
                });
            },
        });
        await draftStore.setPart(serviceId, "audio", null, draft);
        return true;
    } catch (error) {
        logger.error(`Failed to save decoder audio for ${serviceId}: ${error?.stack || error?.message || error}`);
        if (writeAttempted) throw new Error(`Decoder audio may have been updated; check the device before retrying: ${error.message}`);
        throw error;
    }
};

module.exports = { get, stage, save };
