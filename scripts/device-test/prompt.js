"use strict";

const readline = require("node:readline/promises");
const { Writable } = require("node:stream");

module.exports = async (fields) => {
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

    const values = {};
    try {
        for (const field of fields) {
            if (field.secret) {
                process.stdout.write(field.label);
                muted = true;
            }
            try {
                const value = await prompt.question(field.secret ? "" : field.label, { signal: abort.signal });
                values[field.name] = field.trim ? value.trim() : value;
            } finally {
                if (field.secret) {
                    muted = false;
                    process.stdout.write("\n");
                }
            }
        }
    } finally {
        muted = false;
        prompt.close();
    }
    return values;
};
