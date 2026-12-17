jest.mock("@core/logger", () => () => ({ error: jest.fn() }));

const getVideoBitrate = require("./mpegencodevideobitrate-get");

describe("mpegencodevideobitrate-get", () => {
    test("recognizes CBR and CVBR bitrate variants", () => {
        expect(getVideoBitrate({ cbr: 12000000 })).toEqual({ mode: "CBR", value: 12000000 });
        expect(getVideoBitrate({ cvbr: { averageBitrate: 8000000 } }))
            .toEqual({ mode: "CVBR", value: 8000000 });
    });

    test.each([
        ["missing bitrate", undefined],
        ["non-integer CBR", { cbr: 12000000.5 }],
        ["multiple bitrate modes", { cbr: 12000000, cvbr: { averageBitrate: 8000000 } }],
    ])("rejects %s", (_description, bitrate) => {
        expect(() => getVideoBitrate(bitrate)).toThrow("Unsupported video bitrate variant");
    });
});
