const connect = require("./connection");
const prompt = require("../device-test-shared/prompt");
const AppearXAPI = require("../utils/appearx-api");
const { buildCases } = require("./video-profile-cases");
const { buildAudioCases } = require("./audio-cases");
const { buildOutputCases } = require("./output-write-cases");
const { outputReferences, isReadOnly, variants } = require("./output-cases");
const { deviceSession, poll, decoderServices, sourceChoices, writeChanges, inputVariants } = require("./decoder-device");

async function confirmDecoderWrites(services, stored) {
    const candidates = services.filter(({ value }) => typeof value.video?.destination?.sdi?.connectors === "string");
    if (!candidates.length) {
        console.log("Decoder write tests skipped: no SDI decoder services found.");
        return;
    }
    console.log("Optional decoder writes can interrupt video and audio. Choose only a decoder safe to modify:");
    candidates.forEach(({ key, value }, index) => {
        console.log(`${index + 1}. ${JSON.stringify(value.label)} (id: ${JSON.stringify(key)}, ` +
            `slot: ${value.slot}, port: ${JSON.stringify(value.video.destination.sdi.connectors)})`);
    });
    const { selection } = await prompt([{ name: "selection", label: "Decoder service number [Enter to skip]: ", trim: true }]);
    if (!selection) return;
    const service = candidates[Number(selection) - 1];
    if (!/^[1-9]\d*$/.test(selection) || !service) throw new Error("Invalid decoder service selection.");

    let temporaryLabel = "BUG decoder test";
    let suffix = 2;
    while (services.some(({ value }) => value.label === temporaryLabel)) temporaryLabel = `BUG decoder test ${suffix++}`;
    const changes = writeChanges(service, sourceChoices(stored), temporaryLabel);
    console.log(`Selected decoder ${JSON.stringify(service.value.label)} (id: ${JSON.stringify(service.key)}):`);
    for (const { field, uid, original, next, current, alternate } of changes) {
        const name = uid === undefined ? field : `${field} (audio ID ${uid})`;
        const describe = (source) => `${JSON.stringify(source.label ?? source.id)} (id: ${JSON.stringify(source.id)})`;
        console.log(`- ${name}: ${current ? describe(current) : JSON.stringify(original)} -> ` +
            `${alternate ? describe(alternate) : JSON.stringify(next)}`);
    }
    console.log(
        "Each setting will be changed, read back, restored and checked again. No shared profiles or inputs will be changed. " +
        "Do not edit this decoder concurrently. An interruption or disconnect can prevent restoration; " +
        "check the displayed original values and restore them manually if needed."
    );
    const { write } = await prompt([{ name: "write", label: "Run these decoder write tests? [y/N]: ", trim: true }]);
    if (!/^y(?:es)?$/i.test(write)) return;
    return {
        key: service.key,
        label: service.value.label,
        slot: service.value.slot,
        connector: service.value.video.destination.sdi.connectors,
        changes,
    };
}

module.exports = async () => {
    const { host, token } = await connect();
    process.env.APPEAR_X_TEST_HOST = host;
    process.env.APPEAR_X_TEST_TOKEN = token;
    delete process.env.APPEAR_X_TEST_DECODER_WRITE;

    const api = new AppearXAPI({ host });
    api.token = token;
    async function readDevice(path, method, params = {}) {
        try {
            return await api.post({ path, method, params });
        } catch (error) {
            throw new Error(`Failed to read ${method}: ${error.message.split(token).join("[redacted]")}`);
        }
    }
    async function readProfiles(method) {
        const response = await readDevice("mmi/service_encoderpool/api/jsonrpc", `Xger:2.65/${method}`);
        if (!isObjectList(response?.data)) throw new Error(`${method} did not return a valid array.`);
        return response.data;
    }
    function isObjectList(value) {
        return Array.isArray(value) && value.every((item) => item && typeof item === "object" && !Array.isArray(item));
    }
    const errors = {};
    function recordError(name, error) {
        errors[name] = error.message.split(token).join("[redacted]");
        console.error(`Device test discovery ${name}: ${errors[name]}`);
    }
    async function discover(name, operation) {
        try {
            return await operation();
        } catch (error) {
            recordError(name, error);
            return null;
        }
    }

    const [chassisResult, alarmResult, serviceResult, audioResult, videoResult, colorResult, generatorResult] = await Promise.all([
        discover("chassis", async () => {
            const response = await readDevice("mmi/api/jsonrpc", "mmi:5.1/cards/GetChassisInfo");
            if (!isObjectList(response?.data?.cards)) throw new Error("Chassis cards did not return a valid array.");
            return response.data.cards;
        }),
        discover("alarms", async () => {
            const response = await readDevice("mmi/api/jsonrpc", "mmi:5.1/alarms/GetActiveAlarms", { query: {} });
            if (!isObjectList(response?.data)) throw new Error("Alarms did not return a valid array.");
            return response.data;
        }),
        discover("encoder services", async () => {
            const response = await readDevice("mmi/service_encoderpool/api/jsonrpc", "Xger:2.65/coderService/GetCoderServices");
            if (!isObjectList(response?.data)) throw new Error("Encoder services did not return a valid array.");
            return response.data;
        }),
        discover("audio profiles", () => readProfiles("audioProfile/GetAudioProfiles")),
        discover("video profiles", () => readProfiles("videoProfile/GetVideoProfiles")),
        discover("colour profiles", () => readProfiles("colorProfile/GetColorProfiles")),
        discover("test generator profiles", () => readProfiles("testGeneratorProfile/GetTestGeneratorProfiles")),
    ]);
    const servicesData = serviceResult || [];
    const alarms = alarmResult || [];
    const audioProfiles = audioResult || [];
    const videoProfiles = videoResult || [];
    const colorProfiles = colorResult || [];
    const generators = generatorResult || [];
    const ipCards = (chassisResult || []).filter((card) =>
        card.value?.features?.includes("ipinput") || card.value?.features?.includes("ipoutput")
    );
    const interfaceLists = await Promise.all(ipCards.map((card) => discover(`interfaces on slot ${card.value?.slot}`, async () => {
        if (!Number.isInteger(card.value.slot)) throw new Error("An IP card has an invalid slot.");
        const slot = card.value.slot.toString(16);
        const result = await readDevice(
            `board/${slot}/ui/firewall-gui/board/${slot}/api/jsonrpc`,
            "ipGateway:1.56/ipinterface/GetIpInterfaces"
        );
        if (!Array.isArray(result?.data)) throw new Error("Device test discovery returned invalid IP interface data.");
        return result.data;
    })));
    const boards = await Promise.all(ipCards.map((card) => discover(`encoder data on slot ${card.value?.slot}`, async () => {
        if (!Number.isInteger(card.value.slot)) throw new Error("An IP card has an invalid slot.");
        const slot = card.value.slot;
        const hex = slot.toString(16);
        const [inputs, outputs] = await Promise.all([
            readDevice(`board/${slot}/api/jsonrpc`, "board:4.0/services/GetInputServices", {
                query: { value: { servicePresence: "ALL" } },
            }),
            readDevice(`board/${hex}/ui/firewall-gui/board/${hex}/api/jsonrpc`, "ipGateway:1.56/output/GetOutputs"),
        ]);
        if (!Array.isArray(inputs?.data) || !Array.isArray(outputs?.data)) {
            throw new Error("Device test discovery returned invalid board data.");
        }
        return { inputs: inputs.data, outputs: outputs.data };
    })));
    const inputs = boards.flatMap((board) => board?.inputs || []);
    const outputs = boards.flatMap((board) => board?.outputs || []);
    const connectorNames = ["SDI_1A", "SDI_1B", "SDI_1C", "SDI_1D", "SDI_2A", "SDI_2B", "SDI_2C", "SDI_2D"];
    const mapping = await discover("output matching", async () => {
        const matches = [];
        let matchedInputs = false;
        let unavailableMapping = false;
        for (const service of servicesData) {
            const source = service.value?.video?.source;
            const index = Object.keys(source || {}).length === 1 ? connectorNames.indexOf(source?.sdi?.connectors) : -1;
            const input = index < 0 ? null : inputs.find((item) => item.value?.name === `${service.value.slot}:${index}`);
            if (input && !Array.isArray(input.value?.sources)) throw new Error("An input service has invalid sources.");
            const sourceKeys = input ? input.value.sources.map((item) => item.key) : [];
            if (sourceKeys.length) matchedInputs = true;
            if (!sourceKeys.length && outputs.length) unavailableMapping = true;
            for (const output of outputs.filter((item) => outputReferences(item).some((key) => sourceKeys.includes(key)))) {
                matches.push({ output, sourceKeys });
            }
        }
        const variantNames = ["udpSingle", "udpCloned", "nonUdp", "dvb", "mpeg", "atsc", "spts", "raw", "blacklist", "dvbFirstServiceBackup"];
        return {
            matches,
            matchedInputs,
            unavailableMapping,
            outputVariants: Object.fromEntries(variantNames.map((name) => [
                name, matches.some(({ output, sourceKeys }) => variants(output, sourceKeys)[name]),
            ])),
            readOnlyOutputs: matches.some(({ output }) => isReadOnly(output)),
        };
    });
    const matches = mapping?.matches || [];
    const constraints = await import("../utils/mpeg-video-constraints.mjs");
    const capabilities = await discover("video profile capabilities", async () => {
        let cbrSetter = false;
        let latencySetter = false;
        for (const service of servicesData) {
            const profile = videoProfiles.find((item) => item.key === service.value?.video?.profile?.id)?.value;
            const range = constraints.bitrateRange(profile);
            if (!range) continue;
            const latencyProfile = structuredClone(profile);
            constraints.setLatency(latencyProfile, latencyProfile.latency);
            if (constraints.validBitrate(latencyProfile)) latencySetter = true;
            if (Number.isInteger(profile.bitrate?.cbr) && !Object.hasOwn(profile.bitrate, "cvbr")) {
                const bitrateProfile = structuredClone(profile);
                bitrateProfile.bitrate.cbr += bitrateProfile.bitrate.cbr < range.max * 1000000 ? 1 : -1;
                if (constraints.validBitrate(bitrateProfile)) cbrSetter = true;
            }
        }
        return { cbrSetter, latencySetter };
    });
    const discovery = {
        errors,
        alarms: alarms.length,
        alarmNames: alarms.some((alarm) => typeof alarm.alarmName === "string" && alarm.alarmName.length > 0),
        alarmMessages: alarms.some((alarm) =>
            [alarm.details || alarm.alarmDescription, alarm.configObjectLabel].filter(Boolean).join(" - ").length > 0
        ),
        services: servicesData.length,
        sdiServices: servicesData.some((service) => !!service.value?.video?.source?.sdi),
        nonSdiServices: servicesData.some((service) => !service.value?.video?.source?.sdi),
        interfaces: interfaceLists.reduce((count, items) => count + (items?.length || 0), 0),
        audioProfiles: audioProfiles.length,
        videoProfiles: videoProfiles.length,
        colorProfiles: colorProfiles.length,
        outputVariants: mapping?.outputVariants || {},
        matchedInputs: mapping?.matchedInputs || false,
        matchedOutputs: matches.length > 0,
        testGeneratorConsumer: servicesData.some((service) => {
            const id = service.value?.testGenerator?.value?.profile?.id;
            return typeof id === "string" && generators.some((profile) => profile.key === id);
        }),
        readOnlyOutputs: mapping?.readOnlyOutputs || false,
        unavailableMapping: mapping?.unavailableMapping || false,
        cbrSetter: capabilities?.cbrSetter || false,
        latencySetter: capabilities?.latencySetter || false,
    };
    const saveDiscovery = () => { process.env.APPEAR_X_TEST_DISCOVERY = JSON.stringify(discovery); };
    if (chassisResult?.some((card) => card.value?.features?.includes("decoder"))) {
        const chassis = { cards: chassisResult.map(({ value }) => ({
            value: { slot: value?.slot, features: value?.features },
        })) };
        const decoder = await discover("decoder polling", async () => {
            const stored = await poll(deviceSession(host, token), chassis);
            return { stored, services: decoderServices(stored) };
        });
        if (decoder) {
            const { stored, services } = decoder;
            discovery.decoder = {
                chassis,
                services: services.length,
                sdi: services.some(({ value }) => !!value.video?.destination?.sdi),
                video: stored.get("mpegDecoderServiceStatus").some((entry) =>
                    entry?.value?.video?.value?.output?.output?.raw?.valid === true),
                audio: services.some(({ value }) => value.audios?.length > 0),
                ...inputVariants(stored),
            };
            const selection = await confirmDecoderWrites(services, stored);
            if (selection) process.env.APPEAR_X_TEST_DECODER_WRITE = JSON.stringify(selection);
        }
    } else if (chassisResult) {
        console.log("Decoder device tests skipped: no decoder-capable card found.");
    }
    saveDiscovery();

    console.log(
        "The write tests will temporarily change the selected encoder service's name, enabled state, profiles, " +
        "signal-loss setting and audio, and add and remove a temporary output, then attempt to restore them. " +
        "The output will briefly be enabled to 127.0.0.1:6000; the device may reject this destination or send traffic. " +
        "Changes to a shared video profile affect every service using it. Video and audio may be interrupted. " +
        "If the test is interrupted or the device becomes unavailable, restoration cannot be guaranteed. " +
        "Do not edit the selected service, its video profile or the temporary output concurrently."
    );
    const { write } = await prompt([{
        name: "write",
        label: "Run the encoder device write tests? [y/N]: ",
        trim: true,
    }]);
    if (write.toLowerCase() !== "y" && write.toLowerCase() !== "yes") {
        console.log("Device write test skipped.");
        return;
    }

    const services = servicesData.filter((service) =>
        typeof service?.key === "string" &&
        typeof service?.value?.label === "string" &&
        service.value.video?.source?.sdi
    );
    if (!services.length) {
        console.log(serviceResult
            ? "Device write test skipped: no SDI encoder services found."
            : "Device write test skipped: encoder service discovery failed.");
        return;
    }

    console.log("Choose a service with valid video that is safe to modify:");
    services.forEach((service, index) => {
        console.log(
            `${index + 1}. ${JSON.stringify(service.value.label)} (id: ${JSON.stringify(service.key)}, ` +
            `slot: ${JSON.stringify(service.value.slot)}, port: ${JSON.stringify(service.value.video.source.sdi.connectors)})`
        );
    });
    const { selection } = await prompt([
        { name: "selection", label: "Service number: ", trim: true },
    ]);
    const index = Number(selection) - 1;
    if (!/^[1-9]\d*$/.test(selection) || !Number.isSafeInteger(index) || !services[index]) {
        throw new Error("Invalid encoder service selection.");
    }
    const service = services[index];
    let label = "BUG test";
    let suffix = 2;
    while (servicesData.some((item) => item?.value?.label === label)) label = `BUG test ${suffix++}`;
    console.log(
        `Selected service ${JSON.stringify(service.key)}: temporary name ${JSON.stringify(label)}, ` +
        `original name ${JSON.stringify(service.value.label)}.`
    );
    const videoId = service.value.video?.profile?.id;
    const videoProfile = videoProfiles.find((profile) => profile.key === videoId);
    if (!videoProfile?.value) {
        recordError("selected video profile", new Error("The selected video profile is unavailable."));
        saveDiscovery();
        console.error("Device write tests cannot run without the selected video profile.");
        return;
    }
    const colorId = service.value.color?.value?.profile?.id;
    if (colorId && !colorProfiles.some((profile) => profile.key === colorId)) {
        recordError("selected colour profile", new Error("The selected colour profile is unavailable."));
        saveDiscovery();
        console.error("Device write tests cannot run without the selected colour profile.");
        return;
    }
    const generatorId = service.value.testGenerator?.value?.profile?.id;
    const videoCases = await discover("selected video settings", async () => buildCases(videoProfile, constraints));
    if (!videoCases) {
        saveDiscovery();
        console.error("Device write tests cannot run without video profile test options.");
        return;
    }
    const audioPlan = await discover("selected audio settings", async () =>
        buildAudioCases(service, videoProfile, audioProfiles)
    );
    const outputPlan = await discover("selected output settings", async () =>
        buildOutputCases(service, inputs, ipCards, interfaceLists.flatMap((items) => items || []))
    );
    saveDiscovery();
    process.env.APPEAR_X_TEST_WRITE = JSON.stringify({
        key: service.key,
        originalLabel: service.value.label,
        temporaryLabel: label,
        slot: service.value.slot,
        connectors: service.value.video.source.sdi.connectors,
        videoProfile,
        videoCases: videoCases.map(({ name, reason }) => ({ name, reason })),
        audioPlan,
        outputPlan,
        videoAlternative: videoProfiles.some((profile) => typeof profile?.key === "string" && profile.key !== videoId),
        colorAlternative: colorProfiles.some((profile) => typeof profile?.key === "string" && profile.key !== colorId),
        testGenerator: generators.some((profile) => profile.key === generatorId),
    });
};
