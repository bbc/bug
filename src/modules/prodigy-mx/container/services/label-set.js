const prodigyCommand = require("@utils/prodigy-command");

module.exports = async (type, buttonIndex, label) => {
    if (typeof label !== "string") {
        return false;
    }

    const typeMap = {
        source: "input_labels",
        destination: "output_labels",
    };
    return await prodigyCommand(["settings", typeMap[type], buttonIndex], label);
};
