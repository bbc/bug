jest.mock("@core/logger", () => () => ({
    debug: jest.fn(),
    warning: jest.fn(),
}));
jest.mock("axios", () => ({ post: jest.fn() }));

const axios = require("axios");
const AppearXAPI = require("./appearx-api");

const options = {
    host: "appear.example",
    username: "test-user",
    password: "test-password",
};

describe("AppearXAPI", () => {
    beforeEach(() => jest.clearAllMocks());

    test("opens a session and stores the access token", async () => {
        axios.post.mockResolvedValue({ data: { result: { accessToken: "session-token" } } });
        const api = new AppearXAPI(options);

        await expect(api.connect()).resolves.toBe(true);

        expect(api.token).toBe("session-token");
        expect(axios.post).toHaveBeenCalledWith(
            "https://appear.example:443/api/jsonrpc",
            {
                jsonrpc: "2.0",
                method: "authentication:1.0/BeginSession",
                params: { local: { username: "test-user", password: "test-password" } },
                id: "login",
            },
            expect.objectContaining({ timeout: 5000 })
        );
    });

    test("refreshes an existing session token", async () => {
        axios.post.mockResolvedValue({ data: { result: { accessToken: "refreshed-token" } } });
        const api = new AppearXAPI(options);
        api.token = "old-token";

        await expect(api.refreshSession()).resolves.toBe(true);

        expect(api.token).toBe("refreshed-token");
        expect(axios.post).toHaveBeenCalledWith(
            "https://appear.example:443/api/jsonrpc",
            expect.objectContaining({ method: "mmi:1.0/authentication/RefreshSession" }),
            expect.objectContaining({ headers: { Authorization: "Bearer old-token" } })
        );
    });

    test("reconnects after an unauthorized refresh", async () => {
        axios.post
            .mockRejectedValueOnce({ response: { status: 401 } })
            .mockResolvedValueOnce({ data: { result: { accessToken: "new-session" } } });
        const api = new AppearXAPI(options);
        api.token = "expired-session";

        await expect(api.refreshSession()).resolves.toBe(true);

        expect(axios.post).toHaveBeenCalledTimes(2);
        expect(api.token).toBe("new-session");
        expect(axios.post.mock.calls[1][1].method).toBe("authentication:1.0/BeginSession");
    });

    test("posts JSON-RPC requests with the current bearer token", async () => {
        axios.post.mockResolvedValue({ data: { result: { changed: true } } });
        const api = new AppearXAPI(options);
        api.token = "session-token";

        await expect(api.post({
            path: "board/2/api/jsonrpc",
            method: "Xger:2.65/videoProfile/SetVideoProfiles",
            params: { data: [{ key: "profile-1" }] },
            id: "update-profile",
        })).resolves.toEqual({ changed: true });

        expect(axios.post).toHaveBeenCalledWith(
            "https://appear.example:443/board/2/api/jsonrpc",
            {
                jsonrpc: "2.0",
                method: "Xger:2.65/videoProfile/SetVideoProfiles",
                params: { data: [{ key: "profile-1" }] },
                id: "update-profile",
            },
            expect.objectContaining({ headers: { Authorization: "Bearer session-token" } })
        );
    });

    test("rejects API errors and responses without a result", async () => {
        const api = new AppearXAPI(options);
        axios.post.mockResolvedValueOnce({ data: { error: { message: "Invalid request" } } });
        await expect(api.post({ method: "broken", path: "api/jsonrpc" })).rejects.toThrow("Invalid request");

        axios.post.mockResolvedValueOnce({ data: {} });
        await expect(api.post({ method: "empty", path: "api/jsonrpc" })).rejects.toThrow(
            "Appear X API response did not contain a result: empty"
        );
    });

    test("serializes exclusive tasks and allows later tasks after a rejection", async () => {
        const api = new AppearXAPI(options);
        const order = [];
        let releaseFirst;
        const gate = new Promise((resolve) => {
            releaseFirst = resolve;
        });

        const first = api.runTaskExclusive(async () => {
            order.push("first-start");
            await gate;
            order.push("first-end");
        });
        const second = api.runTaskExclusive(async () => {
            order.push("second");
        });

        await Promise.resolve();
        expect(order).toEqual(["first-start"]);
        releaseFirst();
        await Promise.all([first, second]);
        expect(order).toEqual(["first-start", "first-end", "second"]);

        await expect(api.runTaskExclusive(() => Promise.reject(new Error("task failed"))))
            .rejects.toThrow("task failed");
        await expect(api.runTaskExclusive(() => "next task")).resolves.toBe("next task");
    });
});
