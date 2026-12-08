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
                    method: "Xger:2.62/serviceStatus/GetServiceStatus",
                    params: { query: serviceIds },
                });
                await mongoSingle.set("mpegEncoderServiceStatus", status.data || [], 60);
            }
        } catch (err) {
            logger.error(err.stack || err.message || err);
            throw err;
        }
    });
