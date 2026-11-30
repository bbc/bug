jest.mock("@models/panel-config", () => ({ list: jest.fn() }));
jest.mock("@services/panel-delete", () => jest.fn());
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const panelConfigModel = require("@models/panel-config");
const panelDelete = require("@services/panel-delete");
const panelGroupDelete = require("./panelgroup-delete");

describe("panelgroup-delete", () => {
    beforeEach(() => jest.resetAllMocks());

    test("deletes every panel in the group, continuing after a failure", async () => {
        panelConfigModel.list.mockResolvedValue([
            { id: "a", group: "Studio" },
            { id: "b", group: "Studio" },
            { id: "c", group: "Other" },
        ]);
        panelDelete.mockRejectedValueOnce(new Error("boom")).mockResolvedValue(true);

        expect(await panelGroupDelete("Studio")).toBe(true);
        expect(panelDelete.mock.calls).toEqual([["a"], ["b"]]);
    });
});
