import axios from "axios";
import { useMemo, useSyncExternalStore } from "react";

const stores = new Map();

function createStore(baseUrl) {
    let snapshot = { status: "loading", data: null, error: null, busy: false };
    let version = 0;
    let fetching = false;
    let timer;
    const listeners = new Set();
    const publish = (changes) => {
        snapshot = { ...snapshot, ...changes };
        listeners.forEach((listener) => listener());
    };
    const refresh = async () => {
        if (snapshot.busy || fetching) return;
        fetching = true;
        const request = ++version;
        try {
            const response = await axios.get(baseUrl);
            if (response.data?.status !== "success") throw new Error(response.data?.message || "Draft unavailable");
            if (request === version) publish({ status: "success", data: response.data.data, error: null });
        } catch (error) {
            if (request === version) publish({ status: "failure", error: error.response?.data?.message || error.message });
        } finally {
            fetching = false;
            if (request !== version && !snapshot.busy && listeners.size) refresh();
        }
    };
    const perform = async (method, path, body) => {
        if (snapshot.busy) throw new Error("Decoder changes are already being updated");
        version++;
        publish({ busy: true });
        try {
            const response = await axios[method](`${baseUrl}${path}`, body);
            if (response.data?.status !== "success") {
                throw new Error(response.data?.message || "Decoder changes could not be updated");
            }
            if (path === "/save" || method === "delete") publish({ data: null, status: "success", error: null });
            else publish({ data: response.data.data, status: "success", error: null });
            return response.data.data;
        } finally {
            publish({ busy: false });
            refresh();
        }
    };
    return {
        getSnapshot: () => snapshot,
        subscribe: (listener) => {
            listeners.add(listener);
            if (listeners.size === 1) {
                refresh();
                timer = setInterval(refresh, 1000);
            }
            return () => {
                listeners.delete(listener);
                if (!listeners.size) clearInterval(timer);
            };
        },
        stageInput: (data) => perform("post", "/input", data),
        stageAudio: (data) => perform("post", "/audio", data),
        stageOutput: (data) => perform("post", "/output", data),
        save: () => perform("post", "/save"),
        cancel: () => perform("delete", ""),
    };
}

export default function useDecoderDraft(panelId, serviceId) {
    const baseUrl = `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/draft/${encodeURIComponent(serviceId)}`;
    const store = useMemo(() => {
        if (!stores.has(baseUrl)) stores.set(baseUrl, createStore(baseUrl));
        return stores.get(baseUrl);
    }, [baseUrl]);
    const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
    return {
        ...state,
        stageInput: store.stageInput,
        stageAudio: store.stageAudio,
        stageOutput: store.stageOutput,
        save: store.save,
        cancel: store.cancel,
    };
}
