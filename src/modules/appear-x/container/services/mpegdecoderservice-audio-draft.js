"use strict";

const { isDeepStrictEqual } = require("node:util");
const configGet = require("@core/config-get");
const mongoCollection = require("@core/mongo-collection");
const localdataGet = require("@services/localdata-get");
const localdataSet = require("@services/localdata-set");
const audioGet = require("@services/mpegdecoderservice-audio-get");
const updateDecoderService = require("@utils/mpegdecoderservice-update");
const logger = require("@core/logger")(module);

const busy = new Set();
const draftKey = (serviceId) => `decoder-audio:${serviceId}`;

const get = (serviceId) => localdataGet(draftKey(serviceId));

const requireUnprotected = async (serviceId) => {
    const config = await configGet();
    if (!config || (config.protectedServices != null && !Array.isArray(config.protectedServices))) {
        throw new Error("Service protection data is unavailable");
    }
    if (config.protectedServices?.includes(serviceId)) throw new Error("Decoder service is protected");
};

const withLock = async (serviceId, action) => {
    if (busy.has(serviceId)) throw new Error("Decoder audio is already being updated");
    busy.add(serviceId);
    try {
        return await action();
    } finally {
        busy.delete(serviceId);
    }
};

const removeDraft = async (serviceId, draft) => {
    const collection = await mongoCollection("localdata");
    const result = await collection.deleteOne({ key: draftKey(serviceId), localdata: draft });
    if (result.deletedCount !== 1) throw new Error("Pending decoder audio changed; refresh and try again");
};

const addAudio = (audios, original) => {
    if (audios.length >= 8) throw new Error("A decoder can have at most 8 audio entries");
    const modes = {
        MONO: 1, DUALMONO: 2, STEREO: 2, SURROUND_31: 4, SURROUND_51: 6,
        SURROUND_71: 8, SURROUND_514: 10, SURROUND_714: 12, SURROUND_916: 16
    };
    const usedChannels = new Set();
    const uids = original.flatMap((audio) => [audio?.main?.uid, audio?.backup?.value?.uid])
        .filter(Number.isSafeInteger);
    for (const audio of audios) {
        if (!audio?.main) throw new Error("Existing decoder audio is unavailable");
        for (const component of [audio.main, audio.backup?.value].filter(Boolean)) {
            const embedded = component.destination?.embedded;
            const channels = embedded?.channels?.channels;
            const count = modes[embedded?.channelMode?.value];
            if (!Number.isSafeInteger(component.uid) || !count || !Array.isArray(channels) || !channels.length ||
                channels.some((item) => !Number.isInteger(item.channel) || item.channel < 1 ||
                    item.channel > 16 || item.audioEssenceId?.value)) {
                throw new Error("Cannot determine available decoder audio destinations");
            }
            uids.push(component.uid);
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

const stage = (serviceId, action, uid) => withLock(serviceId, async () => {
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
        } else {
            throw new Error("Invalid decoder audio action");
        }
        if (isDeepStrictEqual(audios, original)) {
            if (existing) await removeDraft(serviceId, existing);
            return null;
        }
        const draft = { original, audios };
        if (!(await localdataSet(draftKey(serviceId), draft))) throw new Error("Failed to stage decoder audio");
        return draft;
    } catch (error) {
        logger.error(`Failed to stage decoder audio for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
});

const save = (serviceId) => withLock(serviceId, async () => {
    let writeAttempted = false;
    try {
        await requireUnprotected(serviceId);
        const draft = await get(serviceId);
        if (!draft) throw new Error("No pending decoder audio changes");
        const added = draft.audios.filter((audio) =>
            !draft.original.some((original) => original?.main?.uid === audio?.main?.uid)
        );
        if (added.some((audio) => {
            const channels = audio.main?.destination?.embedded?.channels;
            return channels?.isCustom !== false || channels.channels?.length !== 2 ||
                !Number.isInteger(channels.channels[0]?.channel) ||
                channels.channels[1]?.channel !== channels.channels[0].channel + 1;
        })) {
            throw new Error("Pending decoder audio has an invalid channel pair; cancel and add it again");
        }
        await updateDecoderService(serviceId, (value) => {
            if (!isDeepStrictEqual(value.audios, draft.original)) {
                throw new Error("Decoder audio changed; cancel pending changes and refresh");
            }
            writeAttempted = true;
            return { ...value, audios: draft.audios };
        }, {
            requireUnprotected: true,
            verify: (value) => {
                if (!Array.isArray(value?.audios) || value.audios.length !== draft.audios.length) return false;
                const ids = (audios) => audios.map((audio) => audio?.main?.uid).sort();
                if (!isDeepStrictEqual(ids(value.audios), ids(draft.audios))) return false;
                return added.every((expected) => {
                    const actual = value.audios.find((audio) => audio?.main?.uid === expected.main.uid)?.main;
                    const channels = actual?.destination?.embedded?.channels;
                    const expectedChannels = expected.main.destination.embedded.channels.channels;
                    return !!actual?.source?.ts &&
                        actual.destination?.embedded?.codec?.value === "PCM" &&
                        actual.destination.embedded.channelMode?.value === "STEREO" &&
                        channels?.isCustom === false &&
                        channels.channels?.length === 2 &&
                        channels.channels.every((channel, index) => channel?.channel === expectedChannels[index].channel);
                });
            },
        });
        await removeDraft(serviceId, draft);
        return true;
    } catch (error) {
        logger.error(`Failed to save decoder audio for ${serviceId}: ${error?.stack || error?.message || error}`);
        if (writeAttempted) throw new Error(`Decoder audio may have been updated; check the device before retrying: ${error.message}`);
        throw error;
    }
});

const cancel = (serviceId) => withLock(serviceId, async () => {
    const draft = await get(serviceId);
    if (draft) await removeDraft(serviceId, draft);
    return true;
});

module.exports = { get, stage, save, cancel };
