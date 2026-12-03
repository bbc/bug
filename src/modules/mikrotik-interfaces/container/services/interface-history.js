const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);

module.exports = async (interfaceId, startTime = null, endTime = null) => {
    try {
        if (endTime === null) {
            endTime = Date.now();
        }

        if (startTime === null) {
            startTime = endTime - 60 * 5 * 1000; // 5 mins
        }

        const interfacesCollection = await mongoCollection("interfaces");
        const iface = await interfacesCollection.findOne({ id: interfaceId });
        if (!iface) {
            return [];
        }

        const historyCollection = await mongoCollection("history");

        const history = await historyCollection
            .find({ timestamp: { $gte: new Date(startTime), $lte: new Date(endTime) } })
            .toArray();

        const dataPoints = [];

        for (const eachItem of history) {
            if (eachItem.interfaces[iface.name]) {
                const dataPoint = eachItem.interfaces[iface.name];
                dataPoint.timestamp = new Date(eachItem.timestamp).getTime();
                dataPoints.push(dataPoint);
            }
        }
        return dataPoints;
    } catch (err) {
        err.message = `${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    }
};
