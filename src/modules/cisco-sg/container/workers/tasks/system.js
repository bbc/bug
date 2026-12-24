"use strict";

const logger = require("@core/logger")(module);

module.exports = async ({ snmpAwait, mongoSingle, workerData }) => {
    try {
        const result = await snmpAwait.getMultiple({
            oids: [
                "1.3.6.1.2.1.1.1.0",
                "1.3.6.1.2.1.1.3.0",
                "1.3.6.1.2.1.1.4.0",
                "1.3.6.1.2.1.1.5.0",
                "1.3.6.1.2.1.1.6.0",
            ],
        });

        if (result) {
            const payload = {
                description: result["1.3.6.1.2.1.1.1.0"],
                model: result["1.3.6.1.2.1.1.1.0"]?.match(/SG[A-Z0-9-]*/i)?.[0],
                uptime: result["1.3.6.1.2.1.1.3.0"],
                contact: result["1.3.6.1.2.1.1.4.0"],
                name: result["1.3.6.1.2.1.1.5.0"],
                location: result["1.3.6.1.2.1.1.6.0"],
            };
            const sg200 = /^SG200\b/i.test(payload.model);
            if (!sg200) {
                const newStyleResults = await snmpAwait.subtreeNext({
                    oid: "1.3.6.1.4.1.9.6.1.101.48.61.1.1",
                    firstOnly: true,
                });
                payload["control-version"] = Object.keys(newStyleResults).length === 0 ? 1 : 2;
            }

            logger.debug(`saving system data to db - uptime ${payload.uptime}`);
            await mongoSingle.set("system", payload, 120);
            await mongoSingle.set("model", { address: workerData.address, model: payload.model, sg200 });
        }
    } catch (err) {
        logger.warning(`system task failed: ${err.stack || err.message || err}`);
        return;
    }
};