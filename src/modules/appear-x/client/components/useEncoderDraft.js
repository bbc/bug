import axios from "axios";
import { useMemo, useSyncExternalStore } from "react";

const stores = new Map();

async function request(method, url, body) {
    const { data } = await axios[method](url, body);
    if (data?.status !== "success") throw new Error(data?.message || "Encoder draft request failed");
    return data.data;
}

function createStore(panelId, serviceId) {
    const base = `/container/${encodeURIComponent(panelId)}`;
    const id = encodeURIComponent(serviceId);
    const listeners = new Set();
    let snapshot = { data: null, pending: false, busy: false, committing: false, error: null };
    let confirmed = null;
    let queued = null;
    let debounce;
    let polling;
    let staging = false;
    let reading = false;
    let version = 0;

    const publish = (changes) => {
        snapshot = { ...snapshot, ...changes };
        listeners.forEach((listener) => listener());
    };

    const readDetails = () => request("get", `${base}/mpegencoderservice/${id}`);

    const refresh = async (force = true) => {
        if (snapshot.busy || (reading && !force)) return;
        const current = ++version;
        reading = true;
        try {
            const response = await axios.get(`${base}/localdata/checkpending/${id}`);
            const pending = response.data?.data;
            if (typeof pending !== "boolean") {
                throw new Error(response.data?.message || "Could not check for pending encoder changes");
            }
            if (current !== version) return;
            if (force || !snapshot.data || pending !== snapshot.pending) {
                const data = await readDetails();
                if (current !== version) return;
                confirmed = data;
                publish({ data: structuredClone(data), pending, error: null });
            }
        } catch (error) {
            if (current === version) publish({ error: error.response?.data?.message || error.message });
        } finally {
            if (current === version) reading = false;
        }
    };

    const flush = async () => {
        debounce = undefined;
        if (staging || !queued) return;
        staging = true;
        const data = queued;
        queued = null;
        try {
            await request("post", `${base}/localdata/${id}`, data);
            confirmed = data;
            publish({ pending: true, error: null });
        } catch (error) {
            if (!queued) {
                publish({
                    data: structuredClone(confirmed),
                    error: error.response?.data?.message || error.message,
                });
            }
        } finally {
            staging = false;
            if (queued) {
                if (!debounce) flush();
            } else {
                publish({ busy: false });
            }
        }
    };

    const stage = (data) => {
        if (snapshot.committing) throw new Error("Encoder changes are already being saved or cancelled");
        version++;
        reading = false;
        queued = structuredClone(data);
        clearTimeout(debounce);
        debounce = setTimeout(flush, 400);
        publish({ data, busy: true, error: null });
    };

    const commit = async (path) => {
        if (snapshot.busy) throw new Error("Encoder changes are still being updated");
        if (!snapshot.pending) throw new Error("No pending encoder changes");
        version++;
        reading = false;
        publish({ busy: true, committing: true, error: null });
        try {
            await request("get", `${base}/${path}/${id}`);
            confirmed = null;
            publish({ data: null, pending: false });
        } finally {
            publish({ busy: false, committing: false });
            await refresh();
        }
    };

    return {
        getSnapshot: () => snapshot,
        subscribe: (listener) => {
            listeners.add(listener);
            if (listeners.size === 1) {
                refresh();
                polling = setInterval(() => refresh(false), 1000);
            }
            return () => {
                listeners.delete(listener);
                if (!listeners.size) clearInterval(polling);
            };
        },
        refresh,
        stage,
        save: () => commit("mpegencoderservice/save"),
        cancel: () => commit("localdata/revert"),
    };
}

export default function useEncoderDraft(panelId, serviceId) {
    const key = JSON.stringify([panelId, serviceId]);
    const store = useMemo(() => {
        if (!stores.has(key)) stores.set(key, createStore(panelId, serviceId));
        return stores.get(key);
    }, [key, panelId, serviceId]);
    const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
    return { ...state, refresh: store.refresh, stage: store.stage, save: store.save, cancel: store.cancel };
}
