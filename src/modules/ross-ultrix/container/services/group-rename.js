const ultrixWebApi = require("@utils/ultrix-webapi");
const configGet = require("@core/config-get");
const fetchGroups = require("@utils/fetch-groups");
const logger = require("@core/logger")(module);

module.exports = async (groupId, newGroupName) => {
    if (typeof newGroupName !== "string") {
        throw new Error("newGroupName must be a string");
    }

    let config;
    try {
        config = await configGet();
        if (!config) {
            throw new Error();
        }
    } catch (_error) {
        logger.error(`group-rename: failed to fetch config`);
        return false;
    }

    if (!newGroupName) {
        return false;
    }

    const path = `groupcategory/rename?name=${encodeURIComponent(newGroupName)}&id=${groupId}`
    logger.info(`group-rename: calling '${path}'`);
    await ultrixWebApi.get(path, config)
    await fetchGroups(config);
};
