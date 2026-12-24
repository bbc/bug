module.exports = (panelId) =>
    typeof panelId === "string" && panelId.length > 0 && !/[^A-Za-z0-9_-]/.test(panelId);
