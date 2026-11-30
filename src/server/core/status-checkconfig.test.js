jest.mock("@core/config-get", () => jest.fn());

const configGet = require("@core/config-get");
const statusCheckConfig = require("./status-checkconfig");

describe("status-checkconfig", () => {
    test("returns a critical item when there is no config", async () => {
        configGet.mockResolvedValue(null);
        const result = await statusCheckConfig();
        expect(result).toHaveLength(1);
        expect(result[0]).toMatchObject({ type: "critical", flags: ["configurePanel"] });
    });

    test("returns nothing when a config exists", async () => {
        configGet.mockResolvedValue({ id: "panel" });
        expect(await statusCheckConfig()).toEqual([]);
    });
});
