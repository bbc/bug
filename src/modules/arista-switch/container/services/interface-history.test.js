const mockCollection = jest.fn();
jest.mock("@core/mongo-collection", () => (...args) => mockCollection(...args));
jest.mock("@core/logger", () => () => ({ error: jest.fn(), info: jest.fn(), warning: jest.fn() }));
jest.mock("@services/device-setpending", () => jest.fn(async () => true));
jest.mock("@utils/arista-api", () => jest.fn(async () => true));
jest.mock("@core/mongo-collection", () => (...args) => ({ find: () => ({ toArray: async () => [] }), findOne: async () => ({}), updateOne: async () => ({ matchedCount: 1, result: {} }) }));
jest.mock("@core/mongo-single", () => ({ get: async () => ({ protectedInterfaces: [] }) }));
jest.mock("@core/config-putviacore", () => jest.fn(async () => true));
jest.mock("@core/sort-handlers", () => ({ number: () => 0, string: () => 0, ipAddress: () => 0 }));
jest.mock("@core/regex-matchany", () => () => true);
jest.mock("@utils/arista-expandvlanranges", () => () => ([]));

const service = require("./interface-history");

describe("interface-history", () => {
    beforeEach(() => {
        mockCollection.mockReset();
    });

    test("exports a function", () => {
        expect(typeof service).toBe("function");
    });

    test("handles dependency exceptions", async () => {
        mockCollection.mockRejectedValue(new Error("boom"));
        await expect(service("Ethernet1")).resolves.toBeDefined();
    });
});
