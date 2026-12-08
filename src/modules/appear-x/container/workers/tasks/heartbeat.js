const logger = require("@core/logger")(module);
const heartbeat = require("@core/heartbeat");

module.exports = async ({ api }) =>
    api.runTaskExclusive(async () => {
        try {
            await api.refreshSession();
        } catch (error) {
            logger.error(`Failed to refresh Appear X session for heartbeat: ${error?.stack || error?.message || error}`);
            throw error;
        }
        await heartbeat.set();
    });
