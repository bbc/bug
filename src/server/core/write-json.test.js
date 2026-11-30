const fs = require("fs");
const os = require("os");
const path = require("path");
const writeJson = require("./write-json");
const readJson = require("./read-json");

describe("write-json / read-json", () => {
    let dir;
    beforeEach(() => (dir = fs.mkdtempSync(path.join(os.tmpdir(), "bug-json-"))));
    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    test("writes JSON, creating missing directories, and reads it back", async () => {
        const file = path.join(dir, "nested", "config.json");
        expect(await writeJson(file, { a: 1 })).toBe(true);
        expect(await readJson(file)).toEqual({ a: 1 });
    });

    test("returns false when the write fails", async () => {
        const circular = {};
        circular.self = circular;
        expect(await writeJson(path.join(dir, "bad.json"), circular)).toBe(false);
    });
});
