const ValidationResult = require("./ValidationResult");

describe("ValidationResult", () => {
    test("accepts a valid results array", () => {
        const results = [{ field: "name", state: true, message: "" }];
        expect(new ValidationResult(results).validationResults).toBe(results);
    });

    test.each([
        ["a non-array", "nope"],
        ["a non-boolean state", [{ field: "name", state: "yes", message: "" }]],
        ["a missing field", [{ state: true, message: "" }]],
        ["a missing message", [{ field: "name", state: true }]],
    ])("throws for %s", (_, results) => {
        expect(() => new ValidationResult(results)).toThrow();
    });
});
