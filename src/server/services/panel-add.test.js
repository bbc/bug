jest.mock("@utils/id", () => jest.fn());
jest.mock("@utils/key", () => jest.fn());
jest.mock("@models/panel-config", () => ({ set: jest.fn() }));
jest.mock("@services/module-get", () => jest.fn());
jest.mock("@services/panel-start", () => jest.fn());
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const id = require("@utils/id");
const key = require("@utils/key");
const panelConfigModel = require("@models/panel-config");
const moduleGet = require("@services/module-get");
const panelStart = require("@services/panel-start");
const panelAdd = require("./panel-add");

describe("panel-add", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        id.mockResolvedValue("new-id");
        key.mockResolvedValue("new-key");
        moduleGet.mockResolvedValue({ defaultconfig: { title: "Default", port: 80 } });
    });

    test("merges module defaults, enables the panel, saves and starts it", async () => {
        panelConfigModel.set.mockResolvedValue(true);

        expect(await panelAdd({ module: "m1", title: "Mine" })).toBe(true);
        expect(panelConfigModel.set).toHaveBeenCalledWith({
            id: "new-id",
            key: "new-key",
            module: "m1",
            title: "Mine",
            port: 80,
            enabled: true,
        });
        expect(panelStart).toHaveBeenCalledWith("new-id");
    });

    test("does not start the panel when saving fails", async () => {
        panelConfigModel.set.mockResolvedValue(false);

        await expect(panelAdd({ module: "m1" })).rejects.toThrow("Failed to add panel");
        expect(panelStart).not.toHaveBeenCalled();
    });
});
