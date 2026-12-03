const TielineApi = require("@utils/tieline-api");
const { DOMImplementation, XMLSerializer } = require("@xmldom/xmldom");
const fetchLoadedProgram = require("@utils/fetch-loadedprogram");
const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (programHandle, groupId, connectionId, enabled) => {
    if (!programHandle || !groupId || !connectionId || typeof enabled !== "boolean") {
        throw new Error("invalid connection or auto-reconnect value");
    }

    const config = await configGet();
    if (!config) {
        throw new Error("failed to load config");
    }

    const tielineApi = new TielineApi({
        host: config.address,
        username: config.username,
        password: config.password,
    });

    const loadedProgram = await tielineApi.get("/api/get_loaded_program");
    if (loadedProgram?.result?.["prog-handle"]?._text !== programHandle) {
        throw new Error("the selected program is no longer loaded");
    }

    const xml = new DOMImplementation().createDocument(null, "configuration", null);
    const root = xml.documentElement;
    root.setAttribute("prog-handle", programHandle);
    root.setAttribute("group-id", groupId);
    root.setAttribute("cxn-id", connectionId);
    const connection = xml.createElement("Connection");
    const autoReconnect = xml.createElement("autoReconnect");
    autoReconnect.textContent = String(enabled);
    connection.appendChild(autoReconnect);
    root.appendChild(connection);

    const response = await tielineApi.post("/api/set_cxn_config", new XMLSerializer().serializeToString(xml), {
        raw: true,
    });
    if (response?.result?.["prog-handle"]?._text !== programHandle) {
        throw new Error("codec did not confirm the auto-reconnect update");
    }

    logger.info(`${enabled ? "enabled" : "disabled"} auto-reconnect for ${connectionId}`);

    try {
        await fetchLoadedProgram({ tielineApi, mongoSingle });
        return { refreshed: true };
    } catch (error) {
        logger.warning(`auto-reconnect saved, but failed to refresh the loaded program: ${error.message}`);
        return { refreshed: false };
    }
};
