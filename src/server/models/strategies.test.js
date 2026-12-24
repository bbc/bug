jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/read-json", () => jest.fn());
jest.mock("@core/write-json", () => jest.fn());

const readJson = require("@core/read-json");
const writeJson = require("@core/write-json");
const strategies = require("./strategies");

beforeEach(() => {
    jest.resetAllMocks();
});

test("does not replace unreadable strategy settings with no-login defaults", async () => {
    readJson.mockRejectedValueOnce(new SyntaxError("Malformed JSON"));

    await expect(strategies.list()).rejects.toThrow("Malformed JSON");
    expect(readJson).toHaveBeenCalledTimes(1);
    expect(writeJson).not.toHaveBeenCalled();
});

test("only returns defaults when missing strategy settings can be initialized", async () => {
    const missing = Object.assign(new Error("File not found"), { code: "ENOENT" });
    const defaults = [{ type: "local", enabled: false }];
    readJson.mockRejectedValueOnce(missing).mockResolvedValueOnce(defaults);
    writeJson.mockResolvedValueOnce(false);
    await expect(strategies.list()).rejects.toThrow("Failed to initialize security strategies");

    readJson.mockRejectedValueOnce(missing).mockResolvedValueOnce(defaults);
    writeJson.mockResolvedValueOnce(true);
    await expect(strategies.list()).resolves.toEqual(defaults);
});
