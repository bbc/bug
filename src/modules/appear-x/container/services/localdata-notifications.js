const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);

module.exports = async (serviceIds) => {
    if (!serviceIds.length) return new Map();
    try {
        const collection = await mongoCollection("localdata");
        const drafts = await collection
            .find({ key: { $in: serviceIds } }, { projection: { _id: 0, key: 1 } })
            .toArray();
        return new Map(
            drafts.map(({ key }) => [
                key,
                {
                    id: `bug:unsaved-changes:${key}`,
                    severity: "WARNING",
                    name: "Unsaved changes",
                    message: "Save or revert any changes from the service details page",
                },
            ])
        );
    } catch (error) {
        logger.error(`Failed to list pending service changes: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
