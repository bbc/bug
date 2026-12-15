let bitrateRange;
let setLatency;
let validBitrate;
let validFormat;

beforeAll(async () => {
    ({ bitrateRange, setLatency, validBitrate, validFormat } = await import("./mpeg-video-constraints.mjs"));
});

const makeProfile = (overrides = {}) => ({
    codec: "AVC",
    latency: "NORMAL",
    resolution: {
        vertical: "V_1080",
        horizontal: "H_1920",
        fps: "FPS_50",
        scan: "PROGRESSIVE",
    },
    cparams: { avc: {} },
    gop: { structure: "IPB" },
    bitrate: { cbr: 20000000 },
    ...overrides,
});

describe("mpeg-video-constraints", () => {
    test("validates supported progressive and interlaced formats", () => {
        expect(validFormat(makeProfile())).toBe(true);
        expect(validFormat(makeProfile({
            resolution: {
                vertical: "V_1080",
                horizontal: "H_1920",
                fps: "FPS_25",
                scan: "INTERLACED",
            },
        }))).toBe(true);
        expect(validFormat(makeProfile({
            resolution: {
                vertical: "V_2160",
                horizontal: "H_3840",
                fps: "FPS_50",
                scan: "PROGRESSIVE",
            },
        }))).toBe(false);
        expect(validFormat(makeProfile({
            codec: "HEVC",
            resolution: {
                vertical: "V_2160",
                horizontal: "H_3840",
                fps: "FPS_50",
                scan: "PROGRESSIVE",
            },
        }))).toBe(true);
    });

    test("applies inclusive bitrate boundaries for the selected codec and latency", () => {
        const profile = makeProfile();
        expect(bitrateRange(profile)).toEqual({ min: 1, max: 64 });
        expect(validBitrate({ ...profile, bitrate: { cbr: 1000000 } })).toBe(true);
        expect(validBitrate({ ...profile, bitrate: { cbr: 64000000 } })).toBe(true);
        expect(validBitrate({ ...profile, bitrate: { cbr: 999999 } })).toBe(false);
        expect(validBitrate({ ...profile, bitrate: { cbr: 64000001 } })).toBe(false);
        expect(validBitrate({ ...profile, bitrate: { cbr: 20000000, cvbr: {} } })).toBe(false);
    });

    test("changes latency and matching GOP parameters", () => {
        const profile = makeProfile();

        setLatency(profile, "ULL");

        expect(profile).toMatchObject({
            latency: "ULL",
            gop: {
                structure: "GDR",
                maxBframes: 0,
                size: 64,
                ldb: false,
                hierarchical: false,
                gopMode: "Static",
                idrOnSceneChange: {},
            },
        });
        expect(validBitrate(profile)).toBe(true);
    });

    test("rejects unsupported latency changes", () => {
        expect(() => setLatency(makeProfile(), "INVALID")).toThrow(
            "Cannot change latency for this video profile"
        );
    });
});
