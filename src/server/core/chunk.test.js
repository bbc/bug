const chunk = require("./chunk");

describe("chunk", () => {
    test("splits a string into chunks of the given size", () => {
        expect(chunk("abcdefg", 3)).toEqual(["abc", "def", "g"]);
    });
});
