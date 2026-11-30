const regexMatchAny = require("./regex-matchany");

describe("regex-matchany", () => {
    const regexes = [/^ether/, /^sfp/];

    test("matches a single value against any regex", () => {
        expect(regexMatchAny(regexes, "sfp1")).toBe(true);
        expect(regexMatchAny(regexes, "wlan1")).toBe(false);
    });

    test("matches when any value in an array matches", () => {
        expect(regexMatchAny(regexes, ["wlan1", "ether2"])).toBe(true);
        expect(regexMatchAny(regexes, ["wlan1", "bridge"])).toBe(false);
    });
});
