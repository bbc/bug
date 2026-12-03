const configGet = require("@core/config-get");
const configPutViaCore = require("@core/config-putviacore");
const logger = require("@core/logger")(module);

module.exports = async (type, groupName, newGroupName) => {
    try {
        if (typeof groupName !== "string" || groupName.length === 0) {
            throw new Error("group name is required");
        }

        if (typeof newGroupName !== "string" || newGroupName.length === 0) {
            throw new Error("new group name is required");
        }

        const config = await configGet();
        if (!config) throw new Error("failed to load config");

        const groupVar = `${type}Groups`;
        if (!config[groupVar]) throw new Error(`no groups found for ${groupVar}`);

        // check the old group exists
        const groupExistsCheck = config[groupVar].filter(
            (group) => !group.name.localeCompare(groupName, "en", { sensitivity: "base" })
        );
        if (groupExistsCheck.length === 0) {
            throw new Error(`group "${groupName}" not found in ${groupVar}`);
        }

        // check the new group name doesn't already exist
        const newGroupCheck = config[groupVar].filter(
            (group) => !group.name.localeCompare(newGroupName, "en", { sensitivity: "base" })
        );
        if (newGroupCheck.length > 0) {
            throw new Error(`group "${newGroupName}" already exists in ${groupVar}`);
        }

        // rename the group
        config[groupVar] = config[groupVar].map((eachGroup) => {
            if (!eachGroup.name.localeCompare(groupName, "en", { sensitivity: "base" })) {
                eachGroup.name = newGroupName;
            }
            return eachGroup;
        });

        logger.info(`renamed group "${groupName}" to "${newGroupName}" in ${groupVar}`);
        return await configPutViaCore(config);
    } catch (err) {
        logger.error(err.stack || err.message);
        throw err;
    }
};
