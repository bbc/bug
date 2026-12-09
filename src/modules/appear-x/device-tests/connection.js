"use strict";

require("module-alias/register");

const prompt = require("../device-test-shared/prompt");
const AppearXAPI = require("../utils/appearx-api");

module.exports = async () => {
    const { host, username, password } = await prompt([
        { name: "host", label: "Device address: ", trim: true },
        { name: "username", label: "Username: ", trim: true },
        { name: "password", label: "Password: ", secret: true },
    ]);

    if (!host || !username || !password) {
        throw new Error("Device address, username and password are required.");
    }

    const api = new AppearXAPI({ host, username, password, logConnection: false });
    try {
        await api.connect();
    } catch (error) {
        let message = error.message;
        for (const secret of [password, api.token]) {
            if (secret) message = message.split(secret).join("[redacted]");
        }
        throw new Error(`Authentication failed: ${message}`);
    }

    return { host, token: api.token };
};
