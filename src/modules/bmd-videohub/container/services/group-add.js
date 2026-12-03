const configGet = require("@core/config-get");
const configPutViaCore = require("@core/config-putviacore");
const logger = require("@core/logger")(module);

module.exports = async (type, groupName) => {
    try {
        if (typeof groupName !== "string" || groupName.length === 0) {
            throw new Error("group name is required");
        }

        const config = await configGet();
        if (!config) throw new Error("failed to load config");

        const groupVar = `${type}Groups`;
        if (!config[groupVar]) {
            config[groupVar] = [];
        }

        for (const eachGroup of config[groupVar]) {
            if (eachGroup.name.toLowerCase() === groupName.toLowerCase()) {
                throw new Error(`Group ${groupName} already exists`);
            }
        }

        config[groupVar].push({
            name: groupName,
            value: [],
        });

        logger.info(`added group ${groupName} to ${groupVar}`);
        return await configPutViaCore(config);
    } catch (err) {
        logger.error(err.stack || err.message);
        throw err;
    }
};
