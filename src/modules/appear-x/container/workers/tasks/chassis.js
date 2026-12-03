const logger = require("@core/logger")(module);

module.exports = async ({ api, mongoSingle }) =>
    api.runTaskExclusive(async () => {
        try {
            await api.refreshSession();

            const chassisInfo = await api.post({
                path: "mmi/api/jsonrpc",
                method: "mmi:3.6/cards/GetChassisInfo",
            });
            await mongoSingle.set("chassisInfo", chassisInfo?.data, 60);

            const chassisSettings = await api.post({
                path: "mmi/api/jsonrpc",
                method: "mmi:3.6/chassis/GetChassisSettings",
            });
            await mongoSingle.set("chassisSettings", chassisSettings, 60);

            const ipCards =
                chassisInfo?.data?.cards?.filter(
                    (card) => card.value.features.includes("ipinput") || card.value.features.includes("ipoutput")
                ) || [];

            const ipInterfaces = [];
            for (const card of ipCards) {
                const settings = await api.post({
                    path: `board/ui/board/${card?.value?.slot}/api/jsonrpc`,
                    method: "ipGateway:1.31/ipinterface/GetIpInterfaces",
                });
                ipInterfaces.push(...(settings?.data || []));
            }
            await mongoSingle.set("ipInterfaces", ipInterfaces, 60);
        } catch (err) {
            logger.error(err.stack || err.message || err);
            throw err;
        }
    });
