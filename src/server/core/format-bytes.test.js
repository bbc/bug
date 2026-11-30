const formatBytes = require("./format-bytes");

describe("format-bytes", () => {
    test("formats bytes into the largest suitable unit", () => {
        expect(formatBytes(0)).toBe("0 Bytes");
        expect(formatBytes(undefined)).toBe("0 Bytes");
        expect(formatBytes(1024)).toBe("1 KB");
        expect(formatBytes(1536, 1)).toBe("1.5 KB");
        expect(formatBytes(1024 * 1024 * 5)).toBe("5 MB");
    });
});
