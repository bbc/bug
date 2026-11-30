jest.mock("@models/user", () => ({ list: jest.fn() }));
jest.mock("@core/logger", () => () => ({ info: jest.fn(), error: jest.fn(), warning: jest.fn(), debug: jest.fn() }));

const userModel = require("@models/user");
const userList = require("./user-list");

describe("user-list", () => {
    beforeEach(() => {
        userModel.list.mockResolvedValue([
            { username: "bob", password: "hash1" },
            { username: "alice", password: "hash2" },
        ]);
    });

    test("never returns password hashes", async () => {
        const users = await userList();
        expect(users.every((user) => !("password" in user))).toBe(true);
    });

    test("filters by a case-insensitive partial match", async () => {
        const users = await userList(null, "asc", { username: "ALI" });
        expect(users.map((u) => u.username)).toEqual(["alice"]);
    });

    test("sorts by a supported field in either direction", async () => {
        expect((await userList("username", "asc")).map((u) => u.username)).toEqual(["alice", "bob"]);
        expect((await userList("username", "desc")).map((u) => u.username)).toEqual(["bob", "alice"]);
    });
});
