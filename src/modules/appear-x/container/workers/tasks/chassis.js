const logger = require("@core/logger")(module);

module.exports = async ({ api, mongoSingle }) =>
    api.runTaskExclusive(async () => {
        try {
            await api.refreshSession();

            const chassisInfo = await api.post({
                path: "mmi/api/jsonrpc",
                method: "mmi:5.1/cards/GetChassisInfo",
            });
            await mongoSingle.set("chassisInfo", chassisInfo?.data, 60);

            const chassisSettings = await api.post({
                path: "mmi/api/jsonrpc",
                method: "mmi:5.1/chassis/GetChassisSettings",
            });
            await mongoSingle.set("chassisSettings", chassisSettings, 60);

            const ipCards =
                chassisInfo?.data?.cards?.filter(
                    (card) => card.value.features.includes("ipinput") || card.value.features.includes("ipoutput")
                ) || [];

            const ipInterfaces = [];
            const ipInputInterfaces = [];
            for (const card of ipCards) {
                const slot = card.value.slot.toString(16);
                const settings = await api.post({
                    path: `board/${slot}/ui/firewall-gui/board/${slot}/api/jsonrpc`,
                    method: "ipGateway:1.56/ipinterface/GetIpInterfaces",
                });
                ipInterfaces.push(...(settings?.data || []));
                if (card.value.features.includes("ipinput")) {
                    ipInputInterfaces.push(...(settings?.data || []).map((ipInterface) => ({
                        ...ipInterface,
                        slot: card.value.slot,
                    })));
                }
            }
            await mongoSingle.set("ipInterfaces", ipInterfaces, 60);
            await mongoSingle.set("ipInputInterfaces", ipInputInterfaces, 60);
            const cardCount = Array.isArray(chassisInfo?.data?.cards) ? chassisInfo.data.cards.length : "unknown";
            logger.debug(`updated chassis data: ${cardCount} cards, ${ipInterfaces.length} IP interfaces`);
        } catch (err) {
            logger.error(err.stack || err.message || err);
            throw err;
        }
    });
