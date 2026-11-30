jest.mock("@models/panel-config", () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock("@models/module-upgradestatus", () => ({ get: jest.fn() }));
jest.mock("@services/panel-start", () => jest.fn());
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const panelConfigModel = require("@models/panel-config");
const moduleUpgradeStatusModel = require("@models/module-upgradestatus");
const panelStart = require("@services/panel-start");
const panelEnable = require("./panel-enable");

describe("panel-enable", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        panelConfigModel.get.mockResolvedValue({ id: "p1", module: "m1", enabled: false });
    });

    test("saves the enabled config before starting the panel", async () => {
        panelConfigModel.set.mockResolvedValue(true);
        panelStart.mockResolvedValue(true);

        expect(await panelEnable("p1")).toBe(true);
        expect(panelConfigModel.set).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
        expect(panelStart).toHaveBeenCalledWith("p1");
    });

    test("refuses to enable a panel while its module is upgrading", async () => {
        moduleUpgradeStatusModel.get.mockResolvedValue({ active: true });

        await expect(panelEnable("p1")).rejects.toMatchObject({ code: "PANEL_UPGRADE_IN_PROGRESS" });
        expect(panelConfigModel.set).not.toHaveBeenCalled();
    });

    test("does not start the panel when saving the config fails", async () => {
        panelConfigModel.set.mockResolvedValue(false);

        await expect(panelEnable("p1")).rejects.toThrow("Failed to enable panel id p1");
        expect(panelStart).not.toHaveBeenCalled();
    });
});
