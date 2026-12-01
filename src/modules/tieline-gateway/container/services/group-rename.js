const TielineApi = require("@utils/tieline-api");
const { children, getGroups, setGroup, updateCallerId } = require("@utils/group-properties");
const fetchLoadedProgram = require("@utils/fetch-loadedprogram");
const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (programHandle, groupId, name) => {
    if (
        !programHandle ||
        !groupId ||
        typeof name !== "string" ||
        !name.trim() ||
        /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(name)
    ) {
        throw new Error("invalid stream name or identifiers");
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

    const groups = (await getGroups(tielineApi, programHandle)).filter(
        (element) => element.getAttribute("group-id") === groupId
    );
    if (groups.length !== 1) {
        throw new Error("stream not found in program properties");
    }

    const group = groups[0];
    const names = children(group, "name");
    if (names.length !== 1) {
        throw new Error("stream name not found in program properties");
    }
    names[0].textContent = name;

    const device = await mongoSingle.get("device");
    updateCallerId(group, device?.hostname?.trim() || config.address);
    await setGroup(tielineApi, programHandle, groupId, group);

    logger.info(`updated stream name for ${programHandle} / ${groupId}`);

    try {
        await fetchLoadedProgram({ tielineApi, mongoSingle });
        return { refreshed: true };
    } catch (error) {
        logger.warning(`stream name saved, but failed to refresh the loaded program: ${error.message}`);
        return { refreshed: false };
    }
};
