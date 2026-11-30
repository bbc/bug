jest.mock("@models/module-config", () => ({ list: jest.fn() }));
jest.mock("@models/settings", () => ({ get: jest.fn() }));
jest.mock("@services/docker-listimages", () => jest.fn());
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const moduleConfig = require("@models/module-config");
const settingsModel = require("@models/settings");
const dockerListImages = require("@services/docker-listimages");
const moduleList = require("./module-list");

describe("module-list", () => {
    test("filters by status, attaches images, strips internal fields and sorts by long name", async () => {
        dockerListImages.mockResolvedValue([{ module: "b", id: "img-b" }]);
        settingsModel.get.mockResolvedValue({ moduleStatus: ["stable"] });
        moduleConfig.list.mockResolvedValue([
            { name: "b", longname: "Beta", status: "stable", defaultconfig: {}, devmounts: [] },
            { name: "a", longname: "alpha", status: "stable" },
            { name: "c", longname: "Charlie", status: "experimental" },
        ]);

        const result = await moduleList();

        expect(result.map((m) => m.name)).toEqual(["a", "b"]);
        expect(result[1].image).toEqual({ module: "b", id: "img-b" });
        expect(result[1]).not.toHaveProperty("defaultconfig");
        expect(result[1]).not.toHaveProperty("devmounts");
        expect(result[0].documentationUrl).toMatch(/pages\/modules\/a$/);
    });
});
