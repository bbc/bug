jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/mongo-collection", () => jest.fn());

const mongoCollection = require("@core/mongo-collection");
const getLocalData = require("./localdata-get");
const hasPendingLocalData = require("./localdata-pending");
const revertLocalData = require("./localdata-revert");
const setLocalData = require("./localdata-set");

describe("local data services", () => {
    let collection;

    beforeEach(() => {
        jest.clearAllMocks();
        collection = {
            findOne: jest.fn(),
            deleteOne: jest.fn(),
            replaceOne: jest.fn(),
        };
        mongoCollection.mockResolvedValue(collection);
    });

    test("returns stored local data or null when no record exists", async () => {
        collection.findOne.mockResolvedValue({ localdata: { outputs: [] } });
        await expect(getLocalData("service-1")).resolves.toEqual({ outputs: [] });
        expect(collection.findOne).toHaveBeenCalledWith({ key: "service-1" });

        collection.findOne.mockResolvedValue(null);
        await expect(getLocalData("service-1")).resolves.toBeNull();
    });

    test("reports whether pending local data exists", async () => {
        collection.findOne.mockResolvedValue({ localdata: { encoderService: {} } });
        await expect(hasPendingLocalData("service-1")).resolves.toBe(true);

        collection.findOne.mockResolvedValue(null);
        await expect(hasPendingLocalData("service-1")).resolves.toBe(false);
    });

    test("reverts and upserts local data for the requested service", async () => {
        const deletion = { deletedCount: 1 };
        collection.deleteOne.mockResolvedValue(deletion);
        await expect(revertLocalData("service-1")).resolves.toBe(deletion);
        expect(collection.deleteOne).toHaveBeenCalledWith({ key: "service-1" });

        const write = { acknowledged: true };
        collection.replaceOne.mockResolvedValue(write);
        const localdata = { encoderService: { key: "service-1" }, outputs: [] };
        await expect(setLocalData("service-1", localdata)).resolves.toBe(write);
        expect(collection.replaceOne).toHaveBeenCalledWith(
            { key: "service-1" },
            { key: "service-1", localdata },
            { upsert: true }
        );
    });

    test("propagates collection failures", async () => {
        const error = new Error("database unavailable");
        mongoCollection.mockRejectedValue(error);

        await expect(getLocalData("service-1")).rejects.toBe(error);
        await expect(revertLocalData("service-1")).rejects.toBe(error);
        await expect(setLocalData("service-1", {})).rejects.toBe(error);
    });
});
