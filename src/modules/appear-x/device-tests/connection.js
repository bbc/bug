"use strict";

require("module-alias/register");

const readline = require("node:readline/promises");
const { Writable } = require("node:stream");
const AppearXAPI = require("../utils/appearx-api");

module.exports = async () => {
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
        throw new Error("An interactive terminal is required.");
    }

    let muted = false;
    const output = new Writable({
        write(chunk, encoding, callback) {
            if (!muted) process.stdout.write(chunk, encoding);
            callback();
        },
    });
    const prompt = readline.createInterface({ input: process.stdin, output, terminal: true });
    const abort = new AbortController();
    prompt.on("SIGINT", () => abort.abort());

    let host;
    let username;
    let password;
    try {
        host = (await prompt.question("Device address: ", { signal: abort.signal })).trim();
        username = (await prompt.question("Username: ", { signal: abort.signal })).trim();
        process.stdout.write("Password: ");
        muted = true;
        password = await prompt.question("", { signal: abort.signal });
    } finally {
        muted = false;
        prompt.close();
        process.stdout.write("\n");
    }

    if (!host || !username || !password) {
        throw new Error("Device address, username and password are required.");
    }

    const api = new AppearXAPI({ host, username, password });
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
