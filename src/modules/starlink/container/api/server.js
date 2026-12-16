"use strict";

const register = require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const logger = require("@core/logger")(module);
const app = require("./app");

const port = process.env.PORT || 3200;
const panelId = process.env.PANEL_ID;

const serve = async () => {
    try {
        await mongoDb.connect(panelId);

        app.listen(port, () => {
            logger.info(`API listening on port ${port}`);
        });
    } catch (error) {
        throw error;
    }
};

serve();
