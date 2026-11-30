const obscurePassword = require("./obscure-password");

describe("obscure-password", () => {
    test("keeps only the first and last characters", () => {
        expect(obscurePassword("secret")).toBe("s****t");
    });

    test("fully masks very short passwords", () => {
        expect(obscurePassword("ab")).toBe("**");
    });
});
