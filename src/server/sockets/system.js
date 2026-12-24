const getSystemSettings = require("@services/system-settings-get");
const systemInfo = require("@services/system-info");
const global = require("@utils/globalEmitter");
const logger = require("@core/logger")(module);

const systemHandler = (namespace, socket) => {
    // function to request the system settings
    socket.on("settings", async (data) => {
        const settings = await getSystemSettings();
        socket.emit("settings", { status: settings ? "success" : "failure", data: settings?.data });
    });

    // whenver the setting are changed on the server side broadcast the changes
    const broadcastSettings = (settings) => {
        socket.broadcast.emit("settings", { status: settings ? "success" : "failure", data: settings });
    };
    global.on("settings", broadcastSettings);

    // function to request the system info (Updates and running verion)
    socket.on("info", async (data) => {
        const info = await systemInfo();
        socket.emit("info", { status: info ? "success" : "failure", data: info?.data });
    });

    // whenver the system info changes on the server side broadcast the changes
    const broadcastInfo = async (data) => {
        logger.info("model fired event");
        logger.info(JSON.stringify(data));
        const info = await systemInfo();
        socket.broadcast.emit("info", { status: info ? "success" : "failure", data: info?.data });
    };
    global.on("info", broadcastInfo);

    // The global emitter outlives the socket; release its listeners on disconnect.
    socket.on("disconnect", () => {
        global.off("settings", broadcastSettings);
        global.off("info", broadcastInfo);
    });
};

module.exports = systemHandler;
