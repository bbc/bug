jest.mock("@models/strategies", () => ({ list: jest.fn() }));
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const strategyModel = require("@models/strategies");
const userGetProxyId = require("./user-getproxyid");

describe("user-getproxyid", () => {
    test("reads the id from the header of the first enabled proxy strategy", async () => {
        strategyModel.list.mockResolvedValue([
            { type: "proxy", enabled: false, headerField: "X-Disabled" },
            { type: "local", enabled: true },
            { type: "proxy", enabled: true, headerField: "X-User-Id" },
        ]);

        expect(await userGetProxyId({ "x-user-id": "abc", "x-disabled": "nope" })).toBe("abc");
    });

    test("returns false when no proxy header is present", async () => {
        strategyModel.list.mockResolvedValue([{ type: "proxy", enabled: true, headerField: "X-User-Id" }]);

        expect(await userGetProxyId({})).toBe(false);
    });
});
