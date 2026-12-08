"use strict";

const statusCheckCollection = require("@core/status-checkcollection");
const dishDiagnostics = require("@services/dish-diagnostics");
const StatusItem = require("@core/StatusItem");
const alerts = require("@utils/alerts");

module.exports = async () => {
    const diagnositcs = await dishDiagnostics();
    const status = await statusCheckCollection({
        collectionName: "status",
        message: ["There is no recent data for the Starlink terminal"],
        itemType: "critical",
        timeoutSeconds: 300,
        flags: ["restartPanel", "configurePanel"],
    });

    if (diagnositcs?.alerts) {
        for (const [alertName, alertValue] of Object.entries(diagnositcs.alerts)) {
            if (alertValue === true) {
                status.push(new StatusItem(alerts[alertName]));
            }
        }
    }

    return [].concat(status);
};
