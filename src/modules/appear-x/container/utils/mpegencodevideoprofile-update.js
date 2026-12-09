const appearXApi = require("@utils/appearx-api");
const configGet = require("@core/config-get");
const logger = require("@core/logger")(module);

module.exports = async (encodeVideoProfile) => {
    try {
        const config = await configGet();
        if (!config) {
            throw new Error("Device configuration is unavailable");
        }

        // connect to API
        const XApi = new appearXApi({
            host: config.address,
            username: config.username,
            password: config.password,
        });

        if (!(await XApi.connect())) {
            throw new Error("Device connection failed");
        }
        logger.info(`Updating video profile ${encodeVideoProfile.key}`);
        const result = await XApi.post({
            path: "mmi/service_encoderpool/api/jsonrpc",
            method: "Xger:2.65/videoProfile/SetVideoProfiles",
            params: {
                data: [encodeVideoProfile],
            },
            id: "SetVideoProfiles",
        });
        if (!result) {
            throw new Error("Device did not confirm the video profile update");
        }
        return result;
    } catch (error) {
        logger.error(`Failed to update video profile: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
