"use strict";

const statusCheckCollection = require("@core/status-checkcollection");

module.exports = async () => {
    return [].concat(
        await statusCheckCollection({
            collectionName: "devices",
            message: ["There is no recent data from the router"],
            itemType: "critical",
            timeoutSeconds: 300,
            flags: ["restartPanel", "configurePanel"],
        })
    );
};
