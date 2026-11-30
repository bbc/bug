jest.mock("@models/strategies", () => ({ list: jest.fn(), setAll: jest.fn() }));
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const strategyModel = require("@models/strategies");
const strategyReorder = require("./strategy-reorder");
const strategyListSafe = require("./strategy-listsafe");
const strategyGetEnabledCount = require("./strategy-getenabledcount");

describe("strategy services", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        strategyModel.list.mockResolvedValue([
            { type: "local", name: "Local", description: "d", enabled: true, secret: "s1" },
            { type: "proxy", name: "Proxy", description: "d", enabled: false, secret: "s2" },
        ]);
    });

    test("reorder saves strategies in the requested order and ignores unknown types", async () => {
        strategyModel.setAll.mockResolvedValue(true);

        expect(await strategyReorder(["proxy", "unknown", "local"])).toBe(true);
        expect(strategyModel.setAll.mock.calls[0][0].map((s) => s.type)).toEqual(["proxy", "local"]);
    });

    test("listsafe exposes only non-sensitive fields", async () => {
        const result = await strategyListSafe();
        expect(result[0]).toEqual({ type: "local", name: "Local", description: "d", enabled: true });
    });

    test("getenabledcount counts enabled strategies", async () => {
        expect(await strategyGetEnabledCount()).toBe(1);
    });
});
