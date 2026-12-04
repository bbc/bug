"use strict";

const statusCheckCollection = require("@core/status-checkcollection");

module.exports = async () => {
    return [].concat(
        await statusCheckCollection({
            collectionName: "stats",
            message: ["There is no recent data for the Starlink terminal"],
            itemType: "critical",
            timeoutSeconds: 300,
            flags: ["restartPanel", "configurePanel"],
        })
    );
};
