jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const userRolesCheck = require("./user-roles-check");

describe("user-roles-check", () => {
    test("allows access when either side has no roles defined", () => {
        expect(userRolesCheck(undefined, ["admin"])).toBe(true);
        expect(userRolesCheck(["admin"], undefined)).toBe(true);
    });

    test("allows access when any role matches", () => {
        expect(userRolesCheck(["admin", "user"], ["user"])).toBe(true);
    });

    test("denies access when no role matches or roles are malformed", () => {
        expect(userRolesCheck(["admin"], ["user"])).toBe(false);
        expect(userRolesCheck("admin", ["admin"])).toBe(false);
    });
});
