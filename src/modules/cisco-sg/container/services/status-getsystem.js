
'use strict';

const mongoSingle = require('@core/mongo-single');
const StatusItem = require("@core/StatusItem");
const logger = require("@core/logger")(module);

module.exports = async () => {

    try {
        const dbSystem = await mongoSingle.get('system');
        if (!dbSystem) {
            return [];
        }

        if (!dbSystem?.description) {
            return new StatusItem({
                key: `nodescription`,
                message: `Device active and running`,
                type: "default",
                flags: [],
            })
        }

        let description = dbSystem.description;

        if (dbSystem.model) {
            description = `Switch model ${dbSystem.model} active and running`;
        }

        return new StatusItem({
            key: `description`,
            message: description,
            type: "default",
            flags: [],
        })

    } catch (error) {
        logger.error(`${error.message}`);
        return []
    }
};