"use strict";

const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async () => {
    try {
        // fetch info
        const ipInterfaces = await mongoSingle.get("ipInterfaces");

        return (
            ipInterfaces &&
            ipInterfaces.map((i) => {
                return {
                    id: i.key,
                    isManagementActive: i.value.isManagementActive,
                    label: i.value.label,
                    name: i.value.name,
                    ipv4address: i.value.ipv4.ipAddress,
                };
            })
        );
    } catch (error) {
        logger.error(`Failed to get chassis IP interfaces: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
