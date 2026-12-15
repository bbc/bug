"use strict";

module.exports = (service, direction = "source") => {
    const connection = service?.value?.video?.[direction];
    const connector = connection?.sdi?.connectors;
    if (Object.keys(connection || {}).length !== 1 || typeof connector !== "string" || !connector.startsWith("SDI_")) return null;
    let port = connector.slice(4);
    if (direction === "destination" && ["1AC", "1BD", "2AC", "2BD"].includes(port)) {
        port = port.slice(0, 2);
    }
    const index = ["1A", "1B", "1C", "1D", "2A", "2B", "2C", "2D"].indexOf(port);
    return index < 0 ? null : index;
};
