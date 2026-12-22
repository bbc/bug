const { parentPort, workerData } = require("node:worker_threads");
require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const mongoSingle = require("@core/mongo-single");
const workerTaskManager = require("@core/worker-taskmanager");
const logger = require("@core/logger")(module);

parentPort.postMessage({
    restartDelay: 10000,
    restartOn: ["codecSource"],
});

const main = async () => {
    if (workerData.codecSource) {
        await mongoDb.connect(workerData.id);
    }
    workerTaskManager({
        tasks: [{ name: "codecdb", seconds: 45 }],
        context: { source: workerData.codecSource, mongoSingle },
        baseDir: __dirname,
    });
};

main().catch((err) => {
    logger.error(`startup failure: ${err.stack || err.message || err}`);
    process.exit(1);
});
