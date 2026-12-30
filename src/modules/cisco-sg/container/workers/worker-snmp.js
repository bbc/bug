"use strict";

const { parentPort, workerData } = require("worker_threads");
const register = require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const mongoCollection = require("@core/mongo-collection");
const mongoCreateIndex = require("@core/mongo-createindex");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);
const workerTaskManager = require("@core/worker-taskmanager");
const SnmpAwait = require("@utils/ciscosg-snmp");

parentPort.postMessage({
    restartDelay: 10000,
    restartOn: ["address", "snmpCommunity"],
});

const main = async () => {
    try {
        // connect to the db
        await mongoDb.connect(workerData.id);

        // get the collection references
        const interfacesCollection = await mongoCollection("interfaces");
        const historyCollection = await mongoCollection("history");

        // and now create the index with ttl
        await mongoCreateIndex(interfacesCollection, "timestamp", { expireAfterSeconds: 2700 });
        await mongoCreateIndex(historyCollection, "timestamp", { expireAfterSeconds: 60 * 10 });

        // remove previous values
        await interfacesCollection.deleteMany({});
        await historyCollection.deleteMany({});
        await mongoSingle.clear("pending");
        await mongoSingle.clear("system");
        await mongoSingle.clear("vlans");
        if ((await mongoSingle.get("model"))?.address !== workerData.address) {
            await mongoSingle.clear("model");
        }

        // create new snmp session
        const snmpAwait = new SnmpAwait({
            host: workerData.address,
            community: workerData.snmpCommunity,
        });

        workerTaskManager({
            tasks: [
                { name: "heartbeat", seconds: 5 },
                { name: "interfaces", seconds: 900 },
                { name: "vlans", seconds: 900, retry: true },
                { name: "system", seconds: 30 },
                { name: "pending", seconds: 120, delay: 10 },
                { name: "interfacestate", seconds: 5, delay: 8, retry: true },
                { name: "interfaceconfig", seconds: 300, delay: 10, retry: true },
                { name: "interfacevlans", seconds: 300, delay: 5, retry: true },
                { name: "interfacedetails", seconds: 20, delay: 4, retry: true },
                { name: "interfacepoe", seconds: 20, delay: 4, retry: true },
                { name: "interfacestats", seconds: 10, delay: 5, retry: true },
                { name: "neighbour-fdb", seconds: 20, delay: 22 },
                { name: "neighbour-lldp", seconds: 20, delay: 26 },
            ],
            context: { snmpAwait, interfacesCollection, historyCollection, workerData, mongoSingle },
            baseDir: __dirname,
        });
    } catch (err) {
        logger.error("fatal error");
        logger.error(err.stack || err.message || err);
        process.exit(1);
    }
};

main().catch((err) => {
    logger.error("startup failure");
    logger.error(err.stack || err.message || err);
    process.exit(1);
});