const logger = require("@core/logger")(module);

module.exports = async ({ api, mongoSingle }) =>
    api.runTaskExclusive(async () => {
        try {
            await api.refreshSession();

            const mpegEncoderServices = await mongoSingle.get("mpegEncoderServices");
            const serviceIds =
                mpegEncoderServices?.map((service) => ({
                    id: service.key,
                    slot: service.value.slot,
                }));

            if (mpegEncoderServices) {
                const status = await api.post({
                    path: "mmi/service_encoderpool/api/jsonrpc",
                    method: "Xger:2.65/serviceStatus/GetServiceStatus",
                    params: { query: serviceIds },
                });
                await mongoSingle.set("mpegEncoderServiceStatus", status.data || [], 60);
                const statusCount = Array.isArray(status.data) ? status.data.length : "unknown";
                logger.debug(`updated status for ${statusCount} MPEG encoder services`);
            }
        } catch (err) {
            logger.error(err.stack || err.message || err);
            throw err;
        }
    });
