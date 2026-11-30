jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));
jest.mock("@models/panel-config", () => ({ list: jest.fn() }));
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const mongoSingle = require("@core/mongo-single");
const panelConfigModel = require("@models/panel-config");
const systemContainerHealth = require("./system-containerhealth");

describe("system-containerhealth", () => {
    test("labels containers as panels or core containers", async () => {
        panelConfigModel.list.mockResolvedValue([{ id: "p1", title: "Panel One", module: "m1" }]);
        mongoSingle.get.mockResolvedValue({ containers: [{ name: "p1" }, { name: "bug-core" }] });

        const { data } = await systemContainerHealth();

        expect(data[0]).toMatchObject({ type: "panel", name: "Panel One", module: "m1" });
        expect(data[1]).toMatchObject({ type: "core", name: "bug-core", module: "BUG core" });
    });
});
