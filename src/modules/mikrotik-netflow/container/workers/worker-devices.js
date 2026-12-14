"use strict";

const { parentPort, workerData } = require("worker_threads");
const delay = require("delay");
const register = require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);
const RouterOSApi = require("@core/routeros-api");
const mikrotikParseResults = require("@core/mikrotik-parseresults");
const mongoSaveArray = require("@core/mongo-savearray");

parentPort.postMessage({
    restartDelay: 20000,
    restartOn: ["address", "username", "password"],
});

const main = async () => {
    try {
        await mongoDb.connect(workerData.id);
        const deviceCollection = await mongoCollection("devices");
        await deviceCollection.deleteMany({});

        const routerOsApi = new RouterOSApi({
            host: workerData.address,
            user: workerData.username,
            password: workerData.password,
            timeout: 10,
            keepalive: true,
            onDisconnect: (err) => {
                logger.error(err.message || err);
                process.exit(1);
            },
        });

        logger.info(`Connecting to device at ${workerData.address} with username: ${workerData.username || ""}`);

        await routerOsApi.connect();
        logger.info("Device connected successfully");

        while (true) {
            const data = await routerOsApi.run("/ip/dhcp-server/lease/getall");
            const leases = [];

            for (let i in data) {
                leases.push(
                    mikrotikParseResults({
                        result: data[i],
                        booleanFields: ["radius", "dynamic", "blocked", "disabled"],
                        timeFields: ["expires-after", "last-seen"],
                        arrayFields: ["address-lists"],
                    })
                );
            }

            logger.debug(`Saving ${leases.length} devices(s) to database`);
            await mongoSaveArray(deviceCollection, leases, "id");

            await delay(60 * 1000);
        }
    } catch (err) {
        logger.error("fatal error");
        logger.error(err.stack || err.message || err);
        process.exit();
    }
};

main().catch((err) => {
    logger.error("startup failure");
    logger.error(err.stack || err.message || err);
    process.exit(1);
});
