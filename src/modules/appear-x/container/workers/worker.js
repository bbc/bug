const { parentPort, workerData } = require("node:worker_threads");
require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const mongoCollection = require("@core/mongo-collection");
const mongoSingle = require("@core/mongo-single");
const appearXApi = require("@utils/appearx-api");
const workerTaskManager = require("@core/worker-taskmanager");
const logger = require("@core/logger")(module);

parentPort.postMessage({
    restartDelay: 10000,
    restartOn: ["address", "username", "password"],
});

const main = async () => {
    await mongoDb.connect(workerData.id);

    const api = new appearXApi({
        host: workerData.address,
        username: workerData.username,
        password: workerData.password,
    });

    await api.connect();

    const localdataCollection = await mongoCollection("localdata");
    await localdataCollection.deleteMany({});

    workerTaskManager({
        tasks: [
            { name: "heartbeat", seconds: 5 },
            { name: "alarms", seconds: 5 },
            { name: "chassis", seconds: 30 },
            { name: "mpegencode", seconds: 5, delay: 2 },
            { name: "encodeservicestatus", seconds: 2, delay: 4 },
        ],
        context: { api, mongoSingle },
        baseDir: __dirname,
    });
};

main().catch((err) => {
    logger.error(`startup failure: ${err.stack || err.message || err}`);
    process.exit(1);
});
