jest.mock("@core/config-get", () => jest.fn());
jest.mock("@core/logger", () => () => ({
    debug: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn(),
}));
jest.mock("@core/mongo-collection", () => jest.fn());
jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock("@utils/appearx-api", () => jest.fn());

const configGet = require("@core/config-get");
const mongoCollection = require("@core/mongo-collection");
const mongoSingle = require("@core/mongo-single");
const AppearXApi = require("@utils/appearx-api");
const draft = require("./mpegdecoderservice-draft");
const inputGet = require("./mpegdecoderservice-input-get");
const rename = require("./mpegdecoderservice-rename");
const setEnabled = require("./mpegdecoderservice-setenabled");
const setColorProfile = require("./mpegdecoderservice-setcolorprofile");
const setLatency = require("./mpegdecoderservice-setlatency");

const serviceId = "decoder-1";
const inputSettings = {
    label: "Contribution",
    seamless: false,
    inputBufferSize: 0,
    paths: [{ interfaceId: "d1", address: "239.1.2.3", port: 5000, fec: false }],
};
const ipInterface = {
    key: "d1", slot: 10, value: { name: "D1", ipv4: { enabled: true, ipAddress: "192.0.2.10" } },
};
const internal = {
    key: "encoder-1",
    value: {
        nodeType: "Flow::FlowSource::CoderOutput::",
        name: "Studio",
        sources: [{ key: "internal-1", value: { name: "Main", isPresent: true } }],
    },
};
const videoProfiles = [{ key: "normal", value: { profileType: "DECODER", latency: "NORMAL" } }];
const sourceReference = (value) => ({ key: "MAIN", value });
const inputOwner = (key, name) => ({
    key,
    value: {
        name,
        nodeType: "Flow::FlowSource::IpInputProxy::",
        sources: [{ key: `${key}-auto`, value: { name: "Auto First Service", isPresent: true } }],
    },
});

describe("decoder write services", () => {
    let cache;
    let liveService;
    let liveInputs;
    let usedInput;
    let localdata;
    let collection;
    let post;

    const writes = () => post.mock.calls.map(([request]) => request.method)
        .filter((method) => /\/(?:Set|Delete)/.test(method));

    beforeEach(() => {
        jest.resetAllMocks();
        liveService = {
            key: serviceId,
            value: {
                coderType: "DECODER",
                slot: 2,
                enabled: true,
                label: "Decoder",
                video: {
                    source: { ts: { sources: [] } },
                    destination: { sdi: { connectors: "SDI_1A" } },
                    profile: { id: "normal", cpy: {} },
                },
                audios: [],
                additionalLatency: {},
                signalLoss: "BLACK_FRAME",
                testGenerator: {},
            },
        };
        liveInputs = [];
        usedInput = false;
        localdata = null;
        cache = {
            mpegDecoderServices: [structuredClone(liveService)],
            mpegDecoderInputServices: [internal],
            mpegIpInputs: [],
            mpegIpOutputs: [],
            ipInterfaces: [ipInterface],
            ipInputInterfaces: [ipInterface],
            mpegDecodeVideoProfiles: videoProfiles,
            mpegDecodeTestGeneratorProfiles: [],
        };
        configGet.mockResolvedValue({ address: "192.0.2.1" });
        mongoSingle.get.mockImplementation(async (key) => structuredClone(cache[key]));
        mongoSingle.set.mockImplementation(async (key, value) => {
            cache[key] = structuredClone(value);
            return true;
        });
        collection = {
            findOne: jest.fn(async () => structuredClone(localdata)),
            updateOne: jest.fn(async (_query, { $setOnInsert }) => {
                localdata = structuredClone($setOnInsert);
                return { upsertedCount: 1 };
            }),
            replaceOne: jest.fn(async (_query, next) => {
                localdata = structuredClone(next);
                return { matchedCount: 1 };
            }),
            deleteOne: jest.fn(async () => {
                localdata = null;
                return { deletedCount: 1 };
            }),
        };
        mongoCollection.mockResolvedValue(collection);
        post = jest.fn(async ({ method, params }) => {
            switch (method) {
                case "mmi:5.1/cards/GetChassisInfo":
                    return { data: { cards: [{ value: { slot: 10, features: ["ipinput"] } }] } };
                case "board:4.0/services/GetInputServices":
                    return { data: [internal, ...liveInputs.map(({ key, value }) => inputOwner(key, value.label))] };
                case "ipGateway:1.56/ipinterface/GetIpInterfaces":
                    return { data: [ipInterface] };
                case "ipGateway:1.56/input/GetInputs":
                    return JSON.parse(JSON.stringify({ data: liveInputs }));
                case "ipGateway:1.56/input/SetInputs":
                    liveInputs = [...liveInputs.filter((input) => input.key !== params.data[0].key), ...params.data];
                    return {};
                case "ipGateway:1.56/input/CheckUsageInputs":
                    return { data: [{ key: params.ids[0], value: usedInput }] };
                case "ipGateway:1.56/input/DeleteInputs":
                    liveInputs = liveInputs.filter((input) => !params.ids.includes(input.key));
                    return {};
                case "Xger:2.65/coderService/GetCoderServices":
                    return { data: [structuredClone(liveService)] };
                case "Xger:2.65/coderService/SetCoderServices":
                    liveService = structuredClone(params.data[0]);
                    return {};
                case "Xger:2.65/videoProfile/GetVideoProfiles":
                    return { data: videoProfiles };
                default:
                    throw new Error(`Unexpected RPC: ${method}`);
            }
        });
        AppearXApi.mockReturnValue({ connect: jest.fn().mockResolvedValue(true), post });
    });

    test("creates an IP input, verifies Auto First, and switches the decoder to it", async () => {
        const staged = await draft.stageInput(serviceId, { newInput: inputSettings });
        const inputId = staged.input.newInputId;
        expect(post).not.toHaveBeenCalled();

        await expect(draft.save(serviceId)).resolves.toEqual({ input: { removal: null }, audio: false, output: false });
        expect(writes()).toEqual(["ipGateway:1.56/input/SetInputs", "Xger:2.65/coderService/SetCoderServices"]);
        expect(post).toHaveBeenCalledWith(expect.objectContaining({
            path: "board/a/ui/firewall-gui/board/a/api/jsonrpc",
            method: "ipGateway:1.56/input/SetInputs",
        }));
        expect(liveService.value.video.source.ts.sources).toEqual([sourceReference(`${inputId}-auto`)]);
        await expect(inputGet(serviceId)).resolves.toMatchObject({
            state: "external", inputId, sourceId: `${inputId}-auto`, label: inputSettings.label,
            paths: [{ interfaceName: "D1", address: "239.1.2.3", port: 5000, fec: false }],
        });
        await expect(draft.get(serviceId)).resolves.toBeNull();
    });

    test("does not create an input or clear the draft if the destination is already in use", async () => {
        liveInputs = [{
            key: "existing",
            value: { transportSettings: { udp: { input: { single: {
                destination: { address: "239.1.2.3", port: 5000 },
            } } } } },
        }];
        const staged = await draft.stageInput(serviceId, { newInput: inputSettings });

        await expect(draft.save(serviceId)).rejects.toMatchObject({ code: "IP_INPUT_CONFLICT" });
        expect(writes()).toEqual([]);
        await expect(draft.get(serviceId)).resolves.toEqual(staged);
    });

    describe("with an existing IP input", () => {
        beforeEach(() => {
            const input = {
                key: "old-input", slot: 10,
                value: {
                    label: "Old input", enabled: true,
                    transportSettings: { udp: { inputBufferSize: 0, input: { single: {
                        interfaceId: "d1", destination: { address: "239.1.2.3", port: 5000 }, fec: false, rtp: false,
                    } } } },
                },
            };
            liveService.value.video.source.ts.sources = [sourceReference("old-input-auto")];
            liveInputs = [input];
            cache.mpegDecoderServices = [structuredClone(liveService)];
            cache.mpegIpInputs = [structuredClone(input)];
            cache.mpegDecoderInputServices.push(inputOwner(input.key, input.value.label));
        });

        test("edits the current input in place without rewriting the decoder source or RTP mode", async () => {
            await draft.stageInput(serviceId, { updateInput: inputSettings });

            await expect(draft.save(serviceId)).resolves.toMatchObject({ input: { updated: true } });
            expect(writes()).toEqual(["ipGateway:1.56/input/SetInputs"]);
            expect(liveInputs).toEqual([{ key: "old-input", value: expect.objectContaining({ label: "Contribution" }) }]);
            expect(liveInputs[0].value.transportSettings.udp.input.single.rtp).toBe(false);
            await expect(inputGet(serviceId)).resolves.toMatchObject({ inputId: "old-input", label: "Contribution" });
            await expect(draft.get(serviceId)).resolves.toBeNull();
        });

        test.each([
            ["retained", true],
            ["deleted", false],
        ])("switches to an internal source and reports the old input as %s", async (removal, inUse) => {
            usedInput = inUse;
            await draft.stageInput(serviceId, { sourceId: "internal-1" });

            await expect(draft.save(serviceId)).resolves.toMatchObject({ input: { removal } });
            expect(writes()).toEqual([
                "Xger:2.65/coderService/SetCoderServices",
                ...(!inUse ? ["ipGateway:1.56/input/DeleteInputs"] : []),
            ]);
            expect(cache.mpegIpInputs.map(({ key }) => key)).toEqual(inUse ? ["old-input"] : []);
            await expect(inputGet(serviceId)).resolves.toMatchObject({ state: "internal", sourceId: "internal-1" });
        });

        test("keeps the old IP input and the draft when usage cannot be verified after switching", async () => {
            usedInput = null;
            const staged = await draft.stageInput(serviceId, { sourceId: "internal-1" });

            await expect(draft.save(serviceId)).rejects.toThrow(
                "The decoder source was updated, but the old IP input could not be removed or verified"
            );
            expect(post).toHaveBeenCalledWith(expect.objectContaining({
                method: "ipGateway:1.56/input/CheckUsageInputs",
                params: { ids: ["old-input"] },
            }));
            expect(writes()).toEqual(["Xger:2.65/coderService/SetCoderServices"]);
            expect(liveService.value.video.source.ts.sources).toEqual([sourceReference("internal-1")]);
            expect(liveInputs.map(({ key }) => key)).toEqual(["old-input"]);
            expect(cache.mpegIpInputs.map(({ key }) => key)).toEqual(["old-input"]);
            await expect(draft.get(serviceId)).resolves.toEqual(staged);
        });
    });

    test("stages audio and output together and clears each only after saving", async () => {
        await draft.stageAudio(serviceId, { action: "add" });
        await draft.stageAudio(serviceId, { action: "update", uid: 1, field: "lipSyncAdjustment", value: -150 });
        await draft.stageOutput(serviceId, { field: "additionalLatency", value: -200 });
        expect(post).not.toHaveBeenCalled();

        await expect(draft.save(serviceId)).resolves.toEqual({ input: undefined, audio: true, output: true });
        expect(liveService.value.audios).toMatchObject([{
            main: {
                uid: 1,
                lipSyncAdjustment: { value: -150 },
                destination: { embedded: { channels: { channels: [{ channel: 1 }, { channel: 2 }] } } },
            },
        }]);
        expect(liveService.value.additionalLatency).toEqual({ value: -200 });
        expect(cache.mpegDecoderServices).toEqual([liveService]);
        await expect(draft.get(serviceId)).resolves.toBeNull();
    });

    test("rejects moving audio to an occupied SDI channel pair without changing the draft", async () => {
        await draft.stageAudio(serviceId, { action: "add" });
        const staged = await draft.stageAudio(serviceId, { action: "add" });
        const [first, second] = staged.audio.audios;
        const occupiedChannel = first.main.destination.embedded.channels.channels[0].channel;

        await expect(draft.stageAudio(serviceId, {
            action: "update", uid: second.main.uid, field: "destination", value: occupiedChannel,
        })).rejects.toThrow("The selected embedded audio destination is unavailable or in use");
        expect(post).not.toHaveBeenCalled();
        await expect(draft.get(serviceId)).resolves.toEqual(staged);
    });

    test("rejects Test Generator signal loss without a selected profile", async () => {
        await expect(draft.stageOutput(serviceId, {
            field: "signalLoss", value: "TEST_GENERATOR",
        })).rejects.toThrow("Select a test generator profile before using it for signal loss");
        expect(post).not.toHaveBeenCalled();
        await expect(draft.get(serviceId)).resolves.toBeNull();
    });

    test("reports a partial save and keeps only the unsaved output when the live output has changed", async () => {
        await draft.stageAudio(serviceId, { action: "add" });
        const staged = await draft.stageOutput(serviceId, { field: "label", value: "Pending" });
        liveService.value.label = "Changed on device";

        await expect(draft.save(serviceId)).rejects.toThrow("Decoder audio changes were saved, but output failed");
        expect(writes()).toEqual(["Xger:2.65/coderService/SetCoderServices"]);
        expect(liveService.value.label).toBe("Changed on device");
        await expect(draft.get(serviceId)).resolves.toEqual({ kind: "decoder", output: staged.output });
    });

    test("keeps an output draft when readback does not confirm the write", async () => {
        const staged = await draft.stageOutput(serviceId, { field: "enabled", value: false });
        post.mockImplementationOnce(async () => ({ data: [liveService] }))
            .mockResolvedValueOnce({})
            .mockImplementationOnce(async () => ({ data: [liveService] }));

        await expect(draft.save(serviceId)).rejects.toThrow("Decoder update could not be verified");
        expect(cache.mpegDecoderServices[0].value.enabled).toBe(true);
        await expect(draft.get(serviceId)).resolves.toEqual(staged);
    });

    test("does not overwrite a draft concurrently changed in storage", async () => {
        const staged = await draft.stageOutput(serviceId, { field: "label", value: "First" });
        collection.replaceOne.mockResolvedValueOnce({ matchedCount: 0 });

        await expect(draft.stageOutput(serviceId, { field: "label", value: "Second" }))
            .rejects.toThrow("Pending decoder changes were modified");
        expect(collection.replaceOne).toHaveBeenCalledWith(
            { key: serviceId, localdata: staged },
            { key: serviceId, localdata: { kind: "decoder", output: {
                original: { label: "Decoder" }, values: { label: "Second" },
            } } }
        );
        await expect(draft.cancel(serviceId)).resolves.toBeUndefined();
        await expect(draft.get(serviceId)).resolves.toBeNull();
    });

    test("does not write an output staged before the service was protected", async () => {
        const staged = await draft.stageOutput(serviceId, { field: "enabled", value: false });
        configGet.mockResolvedValue({ protectedServices: [serviceId] });

        await expect(draft.save(serviceId)).rejects.toThrow("Decoder service is protected");
        expect(writes()).toEqual([]);
        await expect(draft.get(serviceId)).resolves.toEqual(staged);
    });

    test("renames, disables and assigns a color profile without changing the decoder source", async () => {
        cache.mpegDecodeColorProfiles = [{ key: "color-1" }];

        await expect(rename(serviceId, " ")).rejects.toThrow("serviceLabel cannot be blank");
        expect(writes()).toEqual([]);
        await expect(rename(serviceId, "Studio output")).resolves.toBe(true);
        await expect(setEnabled(serviceId, false)).resolves.toBe(true);
        await expect(setColorProfile(serviceId, "color-1")).resolves.toBe(true);
        expect(liveService.value).toMatchObject({
            label: "Studio output",
            enabled: false,
            color: { value: { profile: { id: "color-1", cpy: {} } } },
            video: { source: { ts: { sources: [] } } },
        });
        expect(cache.mpegDecoderServices).toEqual([liveService]);
    });

    test("rejects a latency change if the decoder no longer uses that profile", async () => {
        liveService.value.video.profile.id = "replacement";

        await expect(setLatency(serviceId, "normal", "LOW")).rejects.toThrow("Decoder video profile has changed");
        expect(writes()).toEqual([]);
        expect(mongoSingle.set).not.toHaveBeenCalled();
    });

    test("changes the latency on the referenced profile without rewriting the decoder", async () => {
        post.mockImplementationOnce(async () => ({ data: [liveService] }))
            .mockResolvedValueOnce({ data: videoProfiles })
            .mockResolvedValueOnce({});

        await expect(setLatency(serviceId, "normal", "LOW")).resolves.toBe(true);
        const updated = [{ key: "normal", value: { profileType: "DECODER", latency: "LOW" } }];
        expect(post).toHaveBeenLastCalledWith({
            path: "mmi/service_decoderpool/api/jsonrpc",
            method: "Xger:2.65/videoProfile/SetVideoProfiles",
            params: { data: updated },
        });
        expect(writes()).toEqual(["Xger:2.65/videoProfile/SetVideoProfiles"]);
        expect(cache.mpegDecodeVideoProfiles).toEqual(updated);
    });
});
