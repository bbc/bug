jest.mock("@core/worker-store", () => ({ getWorkers: jest.fn() }));

const workerStore = require("@core/worker-store");
const cacheStore = require("@core/cache-store");
const statusCheckWorkers = require("./status-checkworkers");

describe("status-checkworkers", () => {
    beforeEach(() => cacheStore.flushAll());

    test("reports workers that are not running, then serves the cached result", async () => {
        workerStore.getWorkers.mockResolvedValue([
            { filename: "a.js", state: "running" },
            { filename: "b.js", state: "stopped" },
        ]);

        const result = await statusCheckWorkers();
        expect(result).toHaveLength(1);
        expect(result[0]).toMatchObject({ key: "workersnotrunning", type: "error", message: "b.js is not running" });

        workerStore.getWorkers.mockClear();
        expect(await statusCheckWorkers()).toEqual(result);
        expect(workerStore.getWorkers).not.toHaveBeenCalled();
    });
});
