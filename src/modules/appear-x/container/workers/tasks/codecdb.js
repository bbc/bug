const axios = require("axios");
const logger = require("@core/logger")(module);

module.exports = async ({ source, mongoSingle }) => {
    if (!source) return;

    const url = `http://${source}:${process.env.PORT || 3200}/api/capabilities/codec-db`;
    const { data } = await axios.get(url, { timeout: 5000, maxRedirects: 0 }).catch((error) => {
        logger.warning(`Could not refresh codec directory: ${error.message}`);
        throw error;
    });
    if (data?.status !== "success" || !Array.isArray(data.data)) {
        logger.warning("Codec directory returned an invalid response");
        throw new Error("Codec directory returned an invalid response");
    }

    await mongoSingle.set("codecdb", { source, codecs: data.data }, 60);
    logger.debug(`Refreshed ${data.data.length} codec directory entries`);
};
