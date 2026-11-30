jest.mock("@models/panel-config", () => ({ list: jest.fn(), set: jest.fn() }));
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const panelConfigModel = require("@models/panel-config");
const panelGroupRename = require("./panelgroup-rename");

describe("panelgroup-rename", () => {
    beforeEach(() => jest.resetAllMocks());

    test("renames the group on matching panels only, ignoring case", async () => {
        panelConfigModel.list.mockResolvedValue([
            { id: "a", group: "Studio" },
            { id: "b", group: "studio" },
            { id: "c", group: "Other" },
        ]);
        panelConfigModel.set.mockResolvedValue(true);

        expect(await panelGroupRename("STUDIO", "Control Room")).toBe(true);
        expect(panelConfigModel.set).toHaveBeenCalledTimes(2);
        expect(panelConfigModel.set).toHaveBeenCalledWith({ id: "a", group: "Control Room" });
    });

    test("throws when any panel fails to save", async () => {
        panelConfigModel.list.mockResolvedValue([
            { id: "a", group: "Studio" },
            { id: "b", group: "Studio" },
        ]);
        panelConfigModel.set.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

        await expect(panelGroupRename("Studio", "New")).rejects.toThrow("1 of 2 panel(s) failed to rename");
    });

    test("throws when no panels are in the group", async () => {
        panelConfigModel.list.mockResolvedValue([{ id: "c", group: "Other" }]);

        await expect(panelGroupRename("Studio", "New")).rejects.toThrow("No panels found in group 'Studio'");
    });
});
