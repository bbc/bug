const { Server } = require("socket.io");

const containerHandler = require("@sockets/container");
const panelListHandler = require("@sockets/panel-list");
const panelConfigHandler = require("@sockets/panel-config");
const panelHandler = require("@sockets/panel");
const alertHandler = require("@sockets/alert");
const bugHandler = require("@sockets/bug");
const strategiesHandler = require("@sockets/strategies");
const systemHandler = require("@sockets/system");
const userHandler = require("@sockets/user");
const strategyGetEnabledCount = require("@services/strategy-getenabledcount");
const userGet = require("@services/user-get");
const logger = require("@core/logger")(module);
const globalEmitter = require("@utils/globalEmitter");
const passport = require("passport");
const session = require("@utils/session");

const options = {
    cors: {
        origin: "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true
    },
    transports: ['websocket'],
    allowEIO3: true
};

const handshakeOnly = (middleware) => (req, res, next) => {
    // Engine.IO only assigns a transport session ID after the initial handshake.
    if (req._query.sid === undefined) {
        return middleware(req, res, next);
    }
    next();
};

const canAccess = async (socket) => {
    const req = socket.request;
    try {
        if ((await strategyGetEnabledCount()) === 0) {
            return true;
        }
        if (!req.user) {
            return false;
        }
        // The handshake identity can outlive the stored session.
        const currentSession = await new Promise((resolve, reject) => {
            req.sessionStore.get(req.sessionID, (error, storedSession) => {
                if (error) return reject(error);
                resolve(storedSession);
            });
        });
        if (currentSession?.passport?.user !== req.user) {
            return false;
        }
        const user = await userGet(req.user);
        return user?.enabled && user.roles?.some((role) => role === "admin" || role === "user");
    } catch (error) {
        logger.error(`Failed to authorize socket ${socket.id}: ${error.stack || error.message}`);
        return false;
    }
};

const bugSocket = (server) => {
    const io = new Server(server, options);

    // Engine.IO loads the identity for all namespaces; each private namespace authorizes it separately.
    io.engine.use(handshakeOnly(session()));
    io.engine.use(handshakeOnly(passport.initialize()));
    io.engine.use(handshakeOnly(passport.session()));

    const privateNamespaces = [];
    const protect = (namespace, handler) => {
        privateNamespaces.push(namespace);
        namespace.use(async (socket, next) => {
            next((await canAccess(socket)) ? undefined : new Error("Unauthorized"));
        });
        namespace.on("connection", (socket) => {
            // Group private sockets so HTTP logout can disconnect them immediately.
            if (socket.request.user) {
                socket.join(`session:${socket.request.sessionID}`);
            }
            socket.use(async (_packet, next) => {
                if (await canAccess(socket)) {
                    next();
                } else {
                    socket.disconnect();
                }
            });

            // Passive subscribers do not send packets, so also recheck while connected.
            let timer;
            const recheck = async () => {
                if (!(await canAccess(socket))) {
                    socket.disconnect();
                } else if (socket.connected) {
                    timer = setTimeout(recheck, 5000);
                }
            };
            timer = setTimeout(recheck, 5000);
            socket.once("disconnect", () => clearTimeout(timer));
            handler?.(namespace, socket);
        });
    };

    protect(io.of("/"));
    protect(io.of("/panelList"), panelListHandler);
    protect(io.of("/panelConfig"), panelConfigHandler);
    protect(io.of("/panel"), panelHandler);
    protect(io.of("/container"), containerHandler);
    protect(io.of("/alert"), alertHandler);
    protect(io.of("/bug"), bugHandler);
    protect(io.of("/user"), userHandler);
    protect(io.of("/system"), systemHandler);

    const onLogout = (sessionId) => {
        for (const namespace of privateNamespaces) {
            namespace.in(`session:${sessionId}`).disconnectSockets();
        }
    };
    globalEmitter.on("session-logout", onLogout);
    server.once("close", () => globalEmitter.off("session-logout", onLogout));

    // This public namespace supplies sanitized metadata needed to show the login screen.
    const strategiesNamespace = io.of("/strategies");
    strategiesNamespace.on("connection", (socket) => strategiesHandler(strategiesNamespace, socket));
    return io;
};

module.exports = bugSocket;
