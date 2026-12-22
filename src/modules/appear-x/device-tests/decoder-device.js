const AppearXAPI = require("../utils/appearx-api");
const pollDecoder = require("../workers/tasks/mpegdecode");
const {
    getInternalSources, getIpAutoFirstSource, getInputPaths, isSupportedIpInput,
} = require("../utils/mpegdecoder-inputs");

const decoderPath = "mmi/service_decoderpool/api/jsonrpc";
const getServices = "Xger:2.65/coderService/GetCoderServices";
const setServices = "Xger:2.65/coderService/SetCoderServices";
const getStatus = "Xger:2.65/serviceStatus/GetServiceStatus";
const decoderReads = new Set([
    getServices, getStatus, "Xger:2.65/videoProfile/GetVideoProfiles",
    "Xger:2.65/colorProfile/GetColorProfiles", "Xger:2.65/testGeneratorProfile/GetTestGeneratorProfiles",
]);
const boardReads = new Set([
    "ipGateway:1.56/ipinterface/GetIpInterfaces", "ipGateway:1.56/input/GetInputs",
    "ipGateway:1.56/output/GetOutputs", "ipGateway:1.47/status/GetIpInputStatus",
    "ipGateway:1.56/input/CheckUsageInputs",
]);
const getInputServices = "board:4.0/services/GetInputServices";
const inputStatus = "ipGateway:1.47/status/GetIpInputStatus";
const getChassis = "mmi:5.1/cards/GetChassisInfo";
const boardPath = (slot) => `board/${slot.toString(16)}/ui/firewall-gui/board/${slot.toString(16)}/api/jsonrpc`;
const isRecord = (value) => !!value && typeof value === "object" && !Array.isArray(value);

function deviceSession(host, token, Client = AppearXAPI) {
    if (!host || !token) throw new Error("Device test session is unavailable.");
    const api = new Client({ host });
    api.token = token;
    const redact = (error) => String(error?.message ?? error).split(token).join("[redacted]");
    const post = async (request) => {
        try {
            return await api.post(request);
        } catch (error) {
            throw new Error(`${request.method}: ${redact(error)}`);
        }
    };
    const read = async (request) => {
        const { path, method } = request;
        if (!(path === "mmi/api/jsonrpc" && method === getChassis) &&
            !(path === decoderPath && decoderReads.has(method)) &&
            !(/^board\/\d+\/api\/jsonrpc$/.test(path) && method === getInputServices) &&
            !(/^board\/([0-9a-f]+)\/ui\/firewall-gui\/board\/\1\/api\/jsonrpc$/.test(path) && boardReads.has(method))) {
            throw new Error(`Unexpected decoder read RPC: ${method}`);
        }
        const result = await post(request);
        const data = method === getChassis ? result?.data?.cards : result?.data;
        if (!Array.isArray(data) && !(method === inputStatus && isRecord(data))) throw new Error(`${method} returned invalid data.`);
        return result;
    };
    const writeService = (key, service) => {
        if (service?.key !== key || service.value?.coderType !== "DECODER") {
            throw new Error("Refusing to write anything other than the selected decoder.");
        }
        return post({ path: decoderPath, method: setServices, params: { data: [service] } });
    };
    return { read, writeService, redact };
}

async function poll(session, chassis) {
    const stored = new Map([["chassisInfo", chassis], ["alarms", []]]);
    const mongoSingle = {
        get: async (key) => stored.get(key),
        set: async (key, value) => stored.set(key, value),
    };
    const readErrors = [];
    await pollDecoder({
        api: {
            runTaskExclusive: (task) => task(),
            refreshSession: async () => true,
            post: async (request) => {
                try {
                    return await session.read(request);
                } catch (error) {
                    readErrors.push(error.message);
                    throw error;
                }
            },
        },
        mongoSingle,
    });
    if (readErrors.length) throw new Error(readErrors.join("; "));
    if (stored.get("mpegIpInputUsage") === null) throw new Error("CheckUsageInputs returned invalid usage data.");

    const interfaces = [];
    const inputInterfaces = [];
    const outputs = [];
    for (const { value: { slot, features } } of chassis.cards) {
        if (features.includes("ipinput") || features.includes("ipoutput")) {
            const { data } = await session.read({ path: boardPath(slot), method: "ipGateway:1.56/ipinterface/GetIpInterfaces" });
            interfaces.push(...data);
            if (features.includes("ipinput")) inputInterfaces.push(...data.map((entry) => ({ ...entry, slot })));
        }
        if (features.includes("ipoutput")) {
            const { data } = await session.read({ path: boardPath(slot), method: "ipGateway:1.56/output/GetOutputs" });
            outputs.push(...data);
        }
    }
    stored.set("ipInterfaces", interfaces);
    stored.set("ipInputInterfaces", inputInterfaces);
    stored.set("mpegIpOutputs", outputs);
    return stored;
}

function decoderServices(stored) {
    const entries = stored.get("mpegDecoderServices");
    if (!Array.isArray(entries) || entries.some((entry) =>
        typeof entry?.key !== "string" || !entry.key.trim() || typeof entry.value?.coderType !== "string" ||
        (entry.value.coderType === "DECODER" && (!Number.isInteger(entry.value.slot) ||
            typeof entry.value.label !== "string" || typeof entry.value.enabled !== "boolean"))
    )) {
        throw new Error("Decoder service data is incomplete.");
    }
    return entries.filter((entry) => entry.value.coderType === "DECODER");
}

function sourceChoices(stored) {
    const inputServices = stored.get("mpegDecoderInputServices");
    return [
        ...getInternalSources(inputServices).map(({ id, label }) => ({ id, label, inputId: null })),
        ...stored.get("mpegIpInputs").flatMap((input) => {
            const id = getIpAutoFirstSource(input.key, inputServices);
            return id && input.value?.enabled === true && isSupportedIpInput(input)
                ? [{ id, label: input.value.label, inputId: input.key }] : [];
        }),
    ].filter(({ id }, _, all) => all.filter((entry) => entry.id === id).length === 1);
}

function writeChanges(service, sources, temporaryLabel) {
    const { value } = service;
    const changes = [
        { field: "label", original: value.label, next: temporaryLabel },
        { field: "enabled", original: value.enabled, next: !value.enabled },
    ];
    const latency = value.additionalLatency;
    if (isRecord(latency) && (!Object.keys(latency).length ||
        (Object.keys(latency).length === 1 && Number.isInteger(latency.value) && latency.value >= -200 && latency.value <= 100))) {
        changes.push({ field: "additionalLatency", original: latency, next: { value: latency.value === 0 ? 1 : 0 } });
    }
    const audios = Array.isArray(value.audios) ? value.audios : [];
    const audio = audios.map((entry) => entry?.main).find((main) =>
        Number.isSafeInteger(main?.uid) && audios.filter((entry) => entry?.main?.uid === main.uid).length === 1 &&
        main.source?.ts && main.destination?.embedded?.codec?.value === "PCM" &&
        (!main.passthrough || main.profile?.id?.value) && isRecord(main.levelAdjustment) &&
        (!Object.keys(main.levelAdjustment).length ||
            (Object.keys(main.levelAdjustment).length === 1 && Number.isInteger(main.levelAdjustment.value) &&
                (main.levelAdjustment.value === -200 || Math.abs(main.levelAdjustment.value) <= 20)))
    );
    if (audio) {
        changes.push({
            field: "audio level", uid: audio.uid, original: audio.levelAdjustment,
            next: { value: audio.levelAdjustment.value === 0 ? 1 : 0 },
        });
    }
    const source = value.video?.source;
    const refs = source?.ts?.sources;
    if (isRecord(source) && Object.keys(source).length === 1 &&
        Array.isArray(refs) && refs.length === 1 && refs[0]?.key === "MAIN") {
        const current = sources.find(({ id }) => id === refs[0].value);
        const alternate = sources.find(({ id, inputId }) => id !== current?.id && (!inputId || inputId !== current?.inputId));
        if (current && alternate) {
            changes.push({
                field: "source", original: refs, next: [{ ...refs[0], value: alternate.id }],
                current, alternate,
            });
        }
    }
    return changes;
}

function inputVariants(stored) {
    const ipInputs = stored.get("mpegIpInputs");
    return {
        single: ipInputs.some((input) => isSupportedIpInput(input) && getInputPaths(input).paths.length === 1),
        seamless: ipInputs.some((input) => isSupportedIpInput(input) && getInputPaths(input).paths.length === 2),
    };
}

module.exports = { decoderPath, getServices, setServices, getStatus, deviceSession, poll, decoderServices,
    sourceChoices, writeChanges, inputVariants };
