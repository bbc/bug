const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        const statsCollection = await mongoCollection("status");
        const stats = await statsCollection.findOne({}, { sort: { createdAt: -1 } });

        return stats;
    } catch (err) {
        err.message = `${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    }
};
