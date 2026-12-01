const mongoCollection = require("@core/mongo-collection");
const mongoSingle = require("@core/mongo-single");
const { getGroups, setGroup, updateCallerId } = require("@utils/group-properties");
const logger = require("@core/logger")(module);

module.exports = async (tielineApi, config) => {
    try {
        const loadedProgram = await tielineApi.get("/api/get_loaded_program");
        const programHandle = loadedProgram?.result?.["prog-handle"]?._text;
        if (!programHandle) {
            throw new Error("no program is loaded");
        }

        const device = await mongoSingle.get("device");
        const hostname = device?.hostname?.trim() || config.address;
        const groups = await getGroups(tielineApi, programHandle);
        const updates = groups.filter((group) => updateCallerId(group, hostname));

        if (!updates.length) {
            return;
        }

        const connections = await mongoCollection("connections");
        if (await connections.findOne({ state: { $in: ["Connected", "Connecting"] } })) {
            logger.warning("caller IDs could not be updated because a connection is active");
            return;
        }

        for (const group of updates) {
            const groupId = group.getAttribute("group-id");
            await setGroup(tielineApi, programHandle, groupId, group);
            logger.info(`updated caller ID for stream ${groupId}`);
        }
    } catch (error) {
        logger.warning(`could not prepare caller IDs: ${error.message}`);
    }
};
