const appearXApi = require("@utils/appearx-api");
const configGet = require("@core/config-get");
const logger = require("@core/logger")(module);

module.exports = async (encoderService) => {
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
        logger.info(`Updating encoder service ${encoderService.key}`);
        const result = await XApi.post({
            path: "mmi/service_encoderpool/api/jsonrpc",
            method: "Xger:2.65/coderService/SetCoderServices",
            params: {
                data: [encoderService],
            },
            id: "SetEncoderServices",
        });
        if (!result) {
            throw new Error("Device did not confirm the encoder service update");
        }
        return result;
    } catch (error) {
        logger.error(`Failed to update encoder service: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
