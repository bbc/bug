jest.mock("@models/panel-config", () => ({ list: jest.fn() }));
jest.mock("@models/module-config", () => ({ list: jest.fn() }));
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const panelConfigModel = require("@models/panel-config");
const moduleConfigModel = require("@models/module-config");
const cacheStore = require("@core/cache-store");
const panelListByCapability = require("./panel-listbycapability");

describe("panel-listbycapability", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        cacheStore.flushAll();
    });

    test("returns enabled panels whose module has the capability, and caches the result", async () => {
        moduleConfigModel.list.mockResolvedValue([
            { name: "m1", capabilities: ["dhcp"] },
            { name: "m2", capabilities: [] },
        ]);
        panelConfigModel.list.mockResolvedValue([
            { id: "a", module: "m1", enabled: true },
            { id: "b", module: "m1", enabled: false },
            { id: "c", module: "m2", enabled: true },
        ]);

        const result = await panelListByCapability("dhcp");
        expect(result.map((p) => p.id)).toEqual(["a"]);

        await panelListByCapability("dhcp");
        expect(moduleConfigModel.list).toHaveBeenCalledTimes(1);
    });
});
