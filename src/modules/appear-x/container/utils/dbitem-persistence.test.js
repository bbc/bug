jest.mock("@core/mongo-single", () => ({ get: jest.fn(), set: jest.fn() }));

const mongoSingle = require("@core/mongo-single");
const updateItems = require("./dbitem-update");
const deleteItems = require("./dbitem-delete");

describe("database item persistence utilities", () => {
    let consoleLog;

    beforeEach(() => {
        jest.clearAllMocks();
        consoleLog = jest.spyOn(console, "log").mockImplementation(() => {});
        mongoSingle.set.mockResolvedValue(true);
    });

    afterEach(() => {
        consoleLog.mockRestore();
    });

    test("updates existing records and inserts missing records only when upsert is enabled", async () => {
        const collection = [{ key: "existing", value: 1 }];
        mongoSingle.get.mockResolvedValue(collection);

        await expect(updateItems("profiles", [
            { key: "existing", value: 2 },
            { key: "new", value: 3 },
        ], true)).resolves.toBe(true);

        expect(collection).toEqual([
            { key: "existing", value: 2 },
            { key: "new", value: 3 },
        ]);
        expect(mongoSingle.set).toHaveBeenCalledWith("profiles", collection, 60);
    });

    test("does not insert missing records when upsert is disabled", async () => {
        const collection = [{ key: "existing", value: 1 }];
        mongoSingle.get.mockResolvedValue(collection);

        await updateItems("profiles", [{ key: "new", value: 2 }]);

        expect(collection).toEqual([{ key: "existing", value: 1 }]);
        expect(mongoSingle.set).toHaveBeenCalledWith("profiles", collection, 60);
    });

    test("skips database access when there are no IDs to delete", async () => {
        await expect(deleteItems("profiles", [])).resolves.toBe(true);
        expect(mongoSingle.get).not.toHaveBeenCalled();
        expect(mongoSingle.set).not.toHaveBeenCalled();
    });

    test("deletes only records whose keys are listed", async () => {
        mongoSingle.get.mockResolvedValue([
            { key: "keep" },
            { key: "remove-a" },
            { key: "remove-b" },
        ]);

        await expect(deleteItems("profiles", ["remove-a", "remove-b"])).resolves.toBe(true);

        expect(mongoSingle.set).toHaveBeenCalledWith("profiles", [{ key: "keep" }], 60);
    });
});
