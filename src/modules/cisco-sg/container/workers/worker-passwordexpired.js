"use strict";

const { parentPort, workerData } = require("worker_threads");
const delay = require("delay");
const register = require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const logger = require("@core/logger")(module);
const ciscoSGSSH = require("@utils/ciscosg-ssh");
const mongoSingle = require("@core/mongo-single");
const pollInterval = 5 * 60 * 1000; // 5 minutes

// Tell the manager the things you care about
parentPort.postMessage({
	restartDelay: 10000,
	restartOn: ["address", "username", "password"],
});

const main = async () => {
	try {
		// Connect to the db
		await mongoDb.connect(workerData.id);

		while (true) {
			try {
				const model = await mongoSingle.get("model");
				if (!model) {
					await delay(5000);
					continue;
				}

				if (model.sg200) {
					await mongoSingle.set("passwordexpired", false, 1200000);
					await delay(pollInterval);
					continue;
				}

				await ciscoSGSSH({
					host: workerData.address,
					username: workerData.username,
					password: workerData.password,
					timeout: 20000,
					commands: ["exit"],
				});

				await mongoSingle.set("passwordexpired", false, 1200000);
			} catch (error) {
				const errorMessage = error?.stack || error?.message || `${error}`;

				if (errorMessage.includes("exceeded the maximum lifetime")) {
					logger.warning("password has expired!!");
					await mongoSingle.set("passwordexpired", true, 1200000);
				} else {
					logger.error(errorMessage);
				}
			}

			// wait until next poll
			await delay(pollInterval);
		}
	} catch (err) {
		logger.error("password check worker fatal error");
		logger.error(err.stack || err.message || err);
	}
};

main().catch((err) => {
	logger.error("password check worker startup failure");
	logger.error(err.stack || err.message || err);
	process.exit(1);
});
