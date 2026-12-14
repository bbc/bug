const logger = require("@core/logger")(module);

module.exports = async ({ api, mongoSingle }) =>
    api.runTaskExclusive(async () => {
        try {
            await api.refreshSession();

            const mpegEncoderServices = await mongoSingle.get("mpegEncoderServices");
            const chassisInfo = await mongoSingle.get("chassisInfo");
            if (!Array.isArray(chassisInfo?.cards)) {
                throw new Error("Chassis data is unavailable for encoder status polling");
            }
            const encoderSlots = new Set(chassisInfo.cards
                .filter((card) => card.value.features.includes("encoder"))
                .map((card) => card.value.slot));
            const serviceIds =
                mpegEncoderServices?.filter((service) => encoderSlots.has(service.value.slot)).map((service) => ({
                    id: service.key,
                    slot: service.value.slot,
                }));

            if (mpegEncoderServices) {
                const status = serviceIds.length > 0 ? await api.post({
                    path: "mmi/service_encoderpool/api/jsonrpc",
                    method: "Xger:2.65/serviceStatus/GetServiceStatus",
                    params: { query: serviceIds },
                }) : { data: [] };
                if (!Array.isArray(status?.data)) {
                    throw new Error("GetServiceStatus did not return an array of data");
                }
                await mongoSingle.set("mpegEncoderServiceStatus", status.data, 60);
                const statusCount = status.data.length;
                logger.debug(`updated status for ${statusCount} MPEG encoder services`);
            }
        } catch (err) {
            logger.error(err.stack || err.message || err);
            throw err;
        }
    });
