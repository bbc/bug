"use strict";

const { parentPort, workerData } = require("worker_threads");
const delay = require("delay");
const register = require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const logger = require("@core/logger")(module);
const axios = require("axios");
const modulePort = process.env.PORT;
const mongoSingle = require("@core/mongo-single");

// Tell the manager the things you care about
parentPort.postMessage({
    restartDelay: 10000,
    restartOn: ["dhcpSources"],
});

const main = async () => {
    // stagger start of script ...
    await delay(4000);

    // Connect to the db
    await mongoDb.connect(workerData.id);

    await mongoSingle.clear("leases");

    while (true) {
        let dhcpLeases = [];
        const dhcpSources = Array.isArray(workerData?.dhcpSources) ? workerData.dhcpSources : [];

        // loop through each dhcp source and fetch the list
        for (const dhcpSource of dhcpSources) {
            const url = `http://${dhcpSource}:${modulePort}/api/capabilities/dhcp-server`;
            try {
                // make the request
                const response = await axios.get(url, { timeout: 5000 });
                if (response?.data?.status === "success" && Array.isArray(response?.data?.data)) {
                    dhcpLeases = dhcpLeases.concat(response.data.data);
                }
            } catch (error) {
                logger.error(error?.message || `${error}`);
            }
        }

        await mongoSingle.set("leases", dhcpLeases, 60);

        // every 30 seconds
        await delay(30000);
    }
};

main().catch((err) => {
    logger.error("dhcp lease worker startup failure");
    logger.error(err.stack || err.message || err);
    process.exit(1);
});
