const sortHandlers = require("./sort-handlers");

describe("sort-handlers", () => {
    test("string sorts case-insensitively", () => {
        const items = [{ n: "b" }, { n: "A" }, { n: "c" }];
        expect(items.sort((a, b) => sortHandlers.string(a, b, "n")).map((i) => i.n)).toEqual(["A", "b", "c"]);
    });

    test("ipAddress sorts numerically with missing addresses last", () => {
        const items = [{ ip: "10.0.0.10" }, {}, { ip: "10.0.0.2" }];
        expect(items.sort((a, b) => sortHandlers.ipAddress(a, b, "ip")).map((i) => i.ip)).toEqual([
            "10.0.0.2",
            "10.0.0.10",
            undefined,
        ]);
    });

    test("number sorts ascending", () => {
        const items = [{ n: 10 }, { n: 2 }];
        expect(items.sort((a, b) => sortHandlers.number(a, b, "n")).map((i) => i.n)).toEqual([2, 10]);
    });

    test("boolean sorts true first and treats undefined as false", () => {
        const items = [{ b: false }, {}, { b: true }];
        expect(items.sort((a, b) => sortHandlers.boolean(a, b, "b"))[0]).toEqual({ b: true });
    });
});
