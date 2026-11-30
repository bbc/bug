jest.mock("@services/icons-list", () => jest.fn());
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const iconsList = require("@services/icons-list");
const iconsGet = require("./icons-get");

describe("icons-get", () => {
    beforeEach(() => iconsList.mockResolvedValue(["home", "home-fill", "user"]));

    test("filters by name and reports the unlimited match count", async () => {
        expect(await iconsGet("home")).toEqual({ icons: ["home", "home-fill"], length: 2 });
    });

    test("truncates the list to the requested length but keeps the total", async () => {
        expect(await iconsGet(null, null, 1)).toEqual({ icons: ["home"], length: 3 });
    });
});
