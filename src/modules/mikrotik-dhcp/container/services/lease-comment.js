const mongoCollection = require("@core/mongo-collection");
const RouterOSApi = require("@core/routeros-api");
const configGet = require("@core/config-get");
const logger = require("@core/logger")(module);

module.exports = async (leaseId, comment) => {
    if (typeof comment !== "string") {
        throw new Error("comment must be a string");
    }

    try {

        const config = await configGet();
        if (!config) {
            throw new Error("failed to load config");
        }

        const routerOsApi = new RouterOSApi({
            host: config.address,
            user: config.username,
            password: config.password,
            timeout: 10,
        });

        await routerOsApi.run("/ip/dhcp-server/lease/set", [`=numbers=${leaseId}`, `=comment=${comment ? comment : ""}`]);

        const dbLeases = await mongoCollection("leases");
        await dbLeases.updateOne({ id: leaseId }, { $set: { comment: comment || "", lastUpdated: new Date() } });

        return true;
    } catch (err) {
        err.message = err.stack || err.message;
        logger.error(err.message);
        throw err;
    }
};
