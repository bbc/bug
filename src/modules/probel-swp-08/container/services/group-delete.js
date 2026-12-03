const configGet = require("@core/config-get");
const configPutViaCore = require("@core/config-putviacore");

module.exports = async (type, groupName) => {
    if (typeof groupName !== "string" || groupName.length === 0) {
        throw new Error("group name is required");
    }

    const config = await configGet();
    if (!config) {
        return false;
    }
    const groupVar = `${type}Groups`;
    if (!config[groupVar]) {
        config[groupVar] = [];
    }

    config[groupVar] = config[groupVar].filter((group) => {
        return group.name !== groupName;
    });

    return await configPutViaCore(config);
};
