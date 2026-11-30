const StatusItem = require("./StatusItem");

describe("StatusItem", () => {
    test("applies defaults and stamps a timestamp", () => {
        const item = new StatusItem({ key: "k", message: "m", type: "error" });
        expect(item).toMatchObject({ title: null, key: "k", message: "m", type: "error", flags: [] });
        expect(typeof item.timestamp).toBe("number");
    });

    test("throws on an invalid type", () => {
        expect(() => new StatusItem({ key: "k", message: "m", type: "bogus" })).toThrow("invalid");
    });
});
