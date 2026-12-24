jest.mock("@models/strategies", () => ({ list: jest.fn() }));
jest.mock("@utils/session", () => jest.fn());
jest.mock("@services/user-get", () => jest.fn());
jest.mock("@services/panelconfig-get", () => jest.fn());
jest.mock("@sockets/container", () => jest.fn());
jest.mock("@sockets/panel-list", () => jest.fn());
jest.mock("@sockets/panel", () => jest.fn());
jest.mock("@sockets/alert", () => jest.fn());
jest.mock("@sockets/bug", () => jest.fn());
jest.mock("@sockets/user", () => jest.fn());
jest.mock("@sockets/system", () => jest.fn());
jest.mock("@core/logger", () => () => ({
    debug: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
}));

const { createServer } = require("http");
const { once } = require("events");
const express = require("express");
const passport = require("passport");
const request = require("supertest");
const { io: connect } = require("socket.io-client");
const session = require("@utils/session");
const strategies = require("@models/strategies");
const userGet = require("@services/user-get");
const getPanelConfig = require("@services/panelconfig-get");
const logout = require("@routes/logout");
const bugSocket = require("./socket");

const localStrategy = {
    type: "local",
    name: "Local",
    description: "Local accounts",
    enabled: true,
    privateSetting: "fixture",
};

describe("Socket.IO authorization", () => {
    let server;
    let io;
    let clients;
    let sessionStore;

    beforeEach(async () => {
        clients = [];
        strategies.list.mockResolvedValue([localStrategy]);
        userGet.mockResolvedValue({ enabled: true, roles: ["user"] });
        getPanelConfig.mockResolvedValue({ id: "panel-1", title: "Test panel" });

        const middleware = jest.requireActual("@utils/session")();
        session.mockReturnValue(middleware);
        const app = express();
        passport.serializeUser((id, done) => done(null, id));
        passport.deserializeUser((id, done) => done(null, id));
        app.use(middleware, passport.initialize(), passport.session());
        app.post("/login", (req, res, next) => {
            sessionStore = req.sessionStore;
            req.logIn("test-user", (error) => (error ? next(error) : res.sendStatus(204)));
        });
        app.use("/logout", logout);
        server = createServer(app);
        io = bugSocket(server);
        server.listen(0, "127.0.0.1");
        await once(server, "listening");
    });

    afterEach(async () => {
        clients.forEach((socket) => { socket.disconnect(); });
        await io.close();
        jest.clearAllMocks();
    });

    const open = (namespace, cookie) => {
        const socket = connect(`http://127.0.0.1:${server.address().port}${namespace}`, {
            transports: ["websocket"],
            forceNew: true,
            reconnection: false,
            autoConnect: false,
            extraHeaders: cookie ? { Cookie: cookie } : undefined,
        });
        clients.push(socket);
        return socket;
    };

    const login = async () => {
        const response = await request(server).post("/login").expect(204);
        return response.headers["set-cookie"][0].split(";")[0];
    };

    const waitFor = (socket, event) =>
        new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 6500);
            socket.once(event, (data) => {
                clearTimeout(timeout);
                resolve(data);
            });
        });

    test("denies anonymous access to every private namespace before invoking handlers", async () => {
        const namespaces = ["/", "/panelList", "/panelConfig", "/panel", "/container", "/alert", "/bug", "/user", "/system"];
        await Promise.all(
            namespaces.map(async (namespace) => {
                const socket = open(namespace);
                const denied = waitFor(socket, "connect_error");
                socket.connect();
                expect((await denied).message).toBe("Unauthorized");
            })
        );
        expect(getPanelConfig).not.toHaveBeenCalled();
        expect(require("@sockets/container")).not.toHaveBeenCalled();
    });

    test("keeps only sanitized strategy metadata available before login", async () => {
        const socket = open("/strategies");
        const update = waitFor(socket, "event");
        socket.connect();
        expect(await update).toEqual({
            status: "success",
            data: [{ type: "local", name: "Local", description: "Local accounts", enabled: true }],
        });
    });

    test("preserves no-login mode but denies access if strategy lookup fails", async () => {
        strategies.list.mockResolvedValue([]);
        const allowed = open("/panelConfig");
        const connected = waitFor(allowed, "connect");
        allowed.connect();
        await connected;

        strategies.list.mockRejectedValue(new Error("lookup failed"));
        const deniedSocket = open("/panelConfig");
        const denied = waitFor(deniedSocket, "connect_error");
        deniedSocket.connect();
        expect((await denied).message).toBe("Unauthorized");
    });

    test.each([
        { enabled: false, roles: ["user"] },
        { enabled: true, roles: [] },
    ])("denies accounts that are disabled or lack access (%j)", async (user) => {
        const cookie = await login();
        userGet.mockResolvedValue(user);
        const socket = open("/panelConfig", cookie);
        const denied = waitFor(socket, "connect_error");
        socket.connect();
        expect((await denied).message).toBe("Unauthorized");
    });

    test("allows a signed-in subscription and disconnects it on HTTP logout", async () => {
        const cookie = await login();
        const socket = open("/panelConfig", cookie);
        const connected = waitFor(socket, "connect");
        socket.connect();
        await connected;

        const update = waitFor(socket, "event");
        socket.emit("subscribe", "panel-1");
        expect(await update).toEqual({ status: "success", data: { id: "panel-1", title: "Test panel" } });

        const disconnected = waitFor(socket, "disconnect");
        const response = await request(server).post("/logout").set("Cookie", cookie).expect(200);
        expect(response.body.status).toBe("success");
        expect(await disconnected).toBe("io server disconnect");
    });

    test("blocks further subscription requests after the account is disabled", async () => {
        const socket = open("/panelConfig", await login());
        const connected = waitFor(socket, "connect");
        socket.connect();
        await connected;

        userGet.mockResolvedValue({ enabled: false, roles: ["user"] });
        const disconnected = waitFor(socket, "disconnect");
        socket.emit("subscribe", "panel-1");
        expect(await disconnected).toBe("io server disconnect");
        expect(getPanelConfig).not.toHaveBeenCalled();
    });

    test("disconnects a passive subscriber when its session is removed from the store", async () => {
        const socket = open("/panelConfig", await login());
        const connected = waitFor(socket, "connect");
        socket.connect();
        await connected;

        const disconnected = waitFor(socket, "disconnect");
        const sessionId = io.of("/panelConfig").sockets.get(socket.id).request.sessionID;
        await new Promise((resolve, reject) =>
            sessionStore.destroy(sessionId, (error) => (error ? reject(error) : resolve()))
        );
        expect(await disconnected).toBe("io server disconnect");
    }, 8000);
});
