"use strict";

const { isDeepStrictEqual } = require("node:util");
const mongoCollection = require("@core/mongo-collection");
const localdataGet = require("@services/localdata-get");
const logger = require("@core/logger")(module);

const busy = new Set();

const withLock = async (serviceId, action) => {
    if (busy.has(serviceId)) throw new Error("Decoder changes are already being updated");
    busy.add(serviceId);
    try {
        return await action();
    } finally {
        busy.delete(serviceId);
    }
};

const get = async (serviceId) => {
    const draft = await localdataGet(serviceId);
    if (draft && draft.kind !== "decoder") {
        throw new Error("Existing pending changes are not a decoder draft; revert them before continuing");
    }
    return draft;
};

const setPart = async (serviceId, part, value, expected) => {
    try {
        const draft = await get(serviceId);
        if (expected !== undefined && !isDeepStrictEqual(draft?.[part], expected)) {
            throw new Error("Pending decoder changes were modified; refresh and try again");
        }
        const next = { ...draft, kind: "decoder", [part]: value };
        if (value === null) delete next[part];
        const collection = await mongoCollection("localdata");
        if (!next.input && !next.audio && !next.output) {
            if (!draft) return;
            const result = await collection.deleteOne({ key: serviceId, localdata: draft });
            if (result.deletedCount !== 1) throw new Error("Pending decoder changes were modified; refresh and try again");
        } else if (draft) {
            const result = await collection.replaceOne({ key: serviceId, localdata: draft }, { key: serviceId, localdata: next });
            if (result.matchedCount !== 1) throw new Error("Pending decoder changes were modified; refresh and try again");
        } else {
            const result = await collection.updateOne(
                { key: serviceId },
                { $setOnInsert: { key: serviceId, localdata: next } },
                { upsert: true }
            );
            if (result.upsertedCount !== 1) throw new Error("Pending decoder changes were modified; refresh and try again");
        }
    } catch (error) {
        logger.error(`Failed to update decoder draft for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};

const cancel = async (serviceId) => {
    const draft = await get(serviceId);
    if (!draft) return;
    const collection = await mongoCollection("localdata");
    const result = await collection.deleteOne({ key: serviceId, localdata: draft });
    if (result.deletedCount !== 1) throw new Error("Pending decoder changes were modified; refresh and try again");
};

module.exports = { get, setPart, cancel, withLock };
