require("module-alias/register");

jest.mock("@core/config-get", () => jest.fn().mockResolvedValue({}));
jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));
jest.mock("@services/localdata-notifications", () => async () => new Map());

const mongoSingle = require("@core/mongo-single");
const { deviceSession, poll, decoderServices } = require("./decoder-device");
const { getInputPaths, isSupportedIpInput } = require("../utils/mpegdecoder-inputs");
const getConnectorIndex = require("../utils/connectorindex-get");
const list = require("../services/mpegdecoderservice-list");
const inputGet = require("../services/mpegdecoderservice-input-get");
const audioGet = require("../services/mpegdecoderservice-audio-get");
const outputGet = require("../services/mpegdecoderservice-output-get");
const statusGet = require("../services/mpegdecoderservicestatus-get");

const { decoder } = JSON.parse(process.env.APPEAR_X_TEST_DISCOVERY);
const session = deviceSession(process.env.APPEAR_X_TEST_HOST, process.env.APPEAR_X_TEST_TOKEN);
delete process.env.APPEAR_X_TEST_HOST;
delete process.env.APPEAR_X_TEST_TOKEN;

let stored;
let services;

if (decoder) {
    beforeAll(async () => {
        stored = await poll(session, decoder.chassis);
        services = decoderServices(stored);
        mongoSingle.get.mockImplementation(async (key) => stored.get(key));
    }, 120000);
}

(decoder ? test : test.skip)("polls decoder services, profiles and status on decoder-capable chassis", () => {
    for (const key of ["mpegDecodeVideoProfiles", "mpegDecodeColorProfiles", "mpegDecodeTestGeneratorProfiles"]) {
        for (const profile of stored.get(key)) {
            expect(profile).toMatchObject({ key: expect.any(String), value: { label: expect.any(String) } });
        }
    }
    for (const status of stored.get("mpegDecoderServiceStatus")) {
        expect(services.some(({ key }) => key === status?.key)).toBe(true);
        expect(status?.value).toEqual(expect.any(Object));
    }
});

(decoder?.sdi ? test : test.skip)("maps SDI decoder ports, thumbnails and assigned profiles", async () => {
    const sdi = services.filter(({ value }) => value.video?.destination?.sdi);
    expect(sdi.length).toBeGreaterThan(0);
    const listed = await list();
    for (const service of sdi) {
        const { key, value } = service;
        const details = await outputGet(key);
        expect(details).toMatchObject({ slot: value.slot, enabled: value.enabled, label: value.label });
        const connector = details.video.destination.sdi.connectors;
        const match = /^SDI_(\d+[A-D])([A-D])?$/.exec(connector);
        expect(match).not.toBeNull();
        const port = match[2] ? `${match[1]}/${match[2]}` : match[1];
        const item = listed.find(({ id }) => id === key);
        expect(item).toMatchObject({ port, slotPort: `${value.slot} | ${port}` });
        const index = getConnectorIndex(service, "destination");
        if (value.enabled && index !== null) {
            expect(item.thumbnail).toEqual({ slot: value.slot, connectorIndex: index, slotPort: `${value.slot} | ${port}` });
            const status = await statusGet("device-test", key);
            expect(status[0].image).toMatch(new RegExp(`^/container/device-test/thumb/${value.slot}/${index}\\?\\d+$`));
        } else {
            expect(item.thumbnail).toBeNull();
        }
        for (const [reference, profiles] of [
            [details.video.profile, details.videoProfiles],
            [details.color?.value?.profile, details.colorProfiles],
            [details.testGenerator?.value?.profile, details.testProfiles],
        ]) {
            if (reference?.id && !reference.cpy?.value) {
                expect(profiles.some(({ key: id }) => id === reference.id)).toBe(true);
            }
        }
    }
});

(decoder?.services ? test : test.skip)("resolves configured transport-stream sources in decoder details", async () => {
    expect(services.length).toBeGreaterThan(0);
    for (const { key, value } of services) {
        const source = value.video?.source;
        const detail = await inputGet(key);
        const refs = source?.ts?.sources;
        if (Object.keys(source || {}).length !== 1 || !Array.isArray(refs)) {
            expect(["unsupported", "unavailable"]).toContain(detail.state);
        } else if (refs.length === 0) {
            expect(detail.state).toBe("empty");
        } else if (refs.length > 1) {
            expect(detail).toMatchObject({ state: "multiple", sources: expect.any(Array) });
            expect(detail.sources).toHaveLength(refs.length);
        } else {
            const id = refs[0]?.value;
            expect(typeof id).toBe("string");
            const owner = stored.get("mpegDecoderInputServices").find((entry) =>
                entry.key === id || entry.value?.sources?.some(({ key: sourceId }) => sourceId === id)
            );
            if (owner?.value?.nodeType === "Flow::FlowSource::CoderOutput::") {
                expect(detail).toMatchObject({ state: "internal", sourceId: id });
            } else {
                const input = stored.get("mpegIpInputs").find((entry) => entry.key === owner?.key);
                if (input && isSupportedIpInput(input)) {
                    expect(detail).toMatchObject({ state: "external", inputId: input.key, sourceId: id });
                    expect(detail.paths.map(({ address, port }) => ({ address, port })))
                        .toEqual(getInputPaths(input).paths.map(({ destination }) =>
                            ({ address: destination.address, port: destination.port })));
                } else {
                    expect(["unsupported", "unavailable"]).toContain(detail.state);
                }
            }
        }
    }
});

for (const [variant, count] of [["single", 1], ["seamless", 2]]) {
    (decoder?.[variant] && decoder.services ? test : test.skip)(`maps ${variant} IP paths and Auto First availability`, async () => {
        const inputs = stored.get("mpegIpInputs").filter((input) =>
            isSupportedIpInput(input) && getInputPaths(input).paths.length === count);
        expect(inputs.length).toBeGreaterThan(0);
        const selectableDetails = await Promise.all(services.map(({ key }) => inputGet(key)));
        const detail = selectableDetails.find(({ externalSources }) => Array.isArray(externalSources));
        if (!detail) console.log(`Decoder ${variant} IP selection not exercised: no decoder exposes available IP inputs.`);
        for (const input of inputs) {
            const owners = stored.get("mpegDecoderInputServices").filter(({ key, value }) =>
                key === input.key && value?.nodeType?.startsWith("Flow::FlowSource::IpInputProxy::"));
            const autoFirst = owners.length === 1 && owners[0].value.sources?.filter(({ key, value }) =>
                key && value?.name === "Auto First Service" && value.isPresent === true);
            const sourceId = autoFirst?.length === 1 ? autoFirst[0].key : null;
            const paths = getInputPaths(input).paths.map(({ destination }) => {
                expect(destination.port).toBeGreaterThan(0);
                expect(destination.port).toBeLessThanOrEqual(65535);
                return { address: destination.address, port: destination.port };
            });
            if (detail) {
                expect(detail.externalSources.find(({ id }) => id === input.key)).toMatchObject({
                    sourceId,
                    selectable: !!sourceId && input.value.enabled === true,
                    seamless: variant === "seamless",
                    paths,
                });
            }
        }
    });
}

(decoder?.video ? test : test.skip)("formats live SDI video output status", async () => {
    const active = stored.get("mpegDecoderServiceStatus").filter((entry) =>
        entry.value?.video?.value?.output?.output?.raw?.valid === true);
    expect(active.length).toBeGreaterThan(0);
    for (const { key } of active) {
        const blocks = await statusGet("device-test", key);
        const output = blocks.find(({ label }) => label === "Output");
        expect(output.items).toEqual(["SDI", expect.stringMatching(/^\d+[ip]\d+(\.\d+)?$/)]);
    }
});

(decoder?.audio ? test : test.skip)("maps configured audio entries into decoder details and status", async () => {
    const selected = services.filter(({ value }) => value.audios?.length > 0);
    expect(selected.length).toBeGreaterThan(0);
    for (const { key, value } of selected) {
        const audio = await audioGet(key);
        expect(audio.audios.map(({ main }) => main?.uid)).toEqual(value.audios.map(({ main }) => main?.uid));
        expect(audio.audios.every(({ main }) => Number.isSafeInteger(main?.uid))).toBe(true);
        const status = await statusGet("device-test", key);
        const block = status.find(({ label }) => label === "Audio");
        if (block.items[0] !== "Unavailable") {
            expect(block.items[0]).toMatch(new RegExp(`^\\d+/${audio.audios.length}$`));
        }
    }
});
