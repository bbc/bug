const configGet = require("@core/config-get");

module.exports = async (_index, type, label) => {
    if (typeof label !== "string") {
        return false;
    }

    if (type === "source") {
        type = "input";
    }

    if (type === "destination") {
        type = "output";
    }

    if (!["input", "output"].includes(type)) {
        console.log(`ddm-setlabel: invalid type '${type}'`);
        return false;
    }

    if (label === "") {
        label = "-";
    }

    let config;
    try {
        config = await configGet();
        if (!config) {
            throw new Error();
        }
    } catch (_error) {
        console.log(`ddm-setlabel: failed to fetch config`);
        return false;
    }

    try {
        return true;
    } catch (error) {
        console.log("ddm-setlabel: ", error);
        return false;
    }
};
