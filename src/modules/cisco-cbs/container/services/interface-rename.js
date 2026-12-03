const SnmpAwait = require("@core/snmp-await");
const configGet = require("@core/config-get");
const mongoCollection = require("@core/mongo-collection");
const deviceSetPending = require("@services/device-setpending");
const logger = require("@core/logger")(module);

module.exports = async (interfaceId, newName) => {
    let snmpAwait;

    try {
        if (!interfaceId) {
            throw new Error("interfaceId is required");
        }
        if (typeof newName !== "string") {
            throw new Error("interfaceName is required");
        }

        const config = await configGet();
        if (!config) {
            throw new Error("failed to load config");
        }

        // create new snmp session
        snmpAwait = new SnmpAwait({
            host: config.address,
            community: config.snmpCommunity,
        });

        logger.info(`renaming interface ${interfaceId} to '${newName}' ...`);

        // perform SNMP set to rename interface
        await snmpAwait.set({
            oid: `.1.3.6.1.2.1.31.1.1.1.18.${interfaceId}`,
            value: newName.toString(),
        });

        logger.info("success - updating DB");

        // update the DB to match
        const interfacesCollection = await mongoCollection("interfaces");
        const lastUpdated = new Date();
        const dbResult = await interfacesCollection.updateOne(
            { interfaceId: Number(interfaceId) },
            { $set: { alias: newName, lastUpdated } }
        );

        logger.info(`${JSON.stringify(dbResult.result)}`);

        if (dbResult.matchedCount !== 1) {
            throw new Error(
                `expected to update 1 interface in DB, matched ${dbResult.matchedCount}`
            );
        }

        // mark system as pending
        await deviceSetPending(true);

        logger.info("complete");
    } catch (err) {
        err.message = `${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    } finally {
        if (snmpAwait) {
            snmpAwait.close();
        }
    }
};
