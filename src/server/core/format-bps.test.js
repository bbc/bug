const formatBps = require("./format-bps");

describe("format-bps", () => {
    test("formats bits per second as text", () => {
        expect(formatBps(0)).toBe("0");
        expect(formatBps(512)).toBe("512 b/s");
        expect(formatBps(1024 * 1024)).toBe("1 Mb/s");
        expect(formatBps(-2048)).toBe("2 Kb/s");
    });

    test("returns value and label when asObject is set", () => {
        expect(formatBps(1536, 1, true)).toEqual({ value: 1.5, label: "Kb/s" });
    });
});
