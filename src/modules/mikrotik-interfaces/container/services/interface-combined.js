const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);

module.exports = async (interfaceId) => {
    try {
        const dbInterfaces = await mongoCollection("interfaces");
        const iface = await dbInterfaces.findOne({ id: interfaceId });

        if (!iface) {
            return null;
        }

        const dbLinkStats = await mongoCollection("linkstats");
        const linkStats = await dbLinkStats.findOne({ name: iface.name });

        const dbTraffic = await mongoCollection("traffic");
        const traffic = await dbTraffic.findOne({ name: iface.name });

        iface.linkstats = linkStats;
        iface.traffic = traffic;

        return iface;
    } catch (err) {
        err.message = `${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    }
};
