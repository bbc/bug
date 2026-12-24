jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/read-json", () => jest.fn());
jest.mock("@core/write-json", () => jest.fn());
jest.mock("@core/delete-file", () => jest.fn());

const { promises: fs } = require("fs");
const readJson = require("@core/read-json");
const writeJson = require("@core/write-json");
const deleteFile = require("@core/delete-file");
const panelConfig = require("./panel-config");

test("rejects invalid panel IDs before touching storage", async () => {
    const stat = jest.spyOn(fs, "stat");
    try {
        await expect(panelConfig.get("nested/panel")).rejects.toThrow("Invalid panel ID");
        await expect(panelConfig.getChangedDate("nested\\panel")).rejects.toThrow("Invalid panel ID");
        await expect(panelConfig.set({ id: ["panel-1"] })).rejects.toThrow("Invalid panel ID");
        await expect(panelConfig.delete("panel-1\n")).rejects.toThrow("Invalid panel ID");
        expect(readJson).not.toHaveBeenCalled();
        expect(writeJson).not.toHaveBeenCalled();
        expect(deleteFile).not.toHaveBeenCalled();
        expect(stat).not.toHaveBeenCalled();
    } finally {
        stat.mockRestore();
    }
});
