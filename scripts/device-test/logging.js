"use strict";

jest.mock("@core/logger", () => (owner) => {
    const filename = require("node:path").basename(owner.filename);
    const { inspect } = require("node:util");
    return {
        debug: () => {},
        info: () => {},
        http: () => {},
        ...Object.fromEntries(["error", "warning"].map((level) => [
            level,
            (...args) => {
                const message = args
                    .map((arg) => (arg instanceof Error ? arg.message : typeof arg === "string" ? arg : inspect(arg)))
                    .join(" ")
                    .split("\n")
                    .filter((line) => !/^\s+at\s/.test(line))
                    .join("\n");
                process.stderr.write(`${level}: ${filename}: ${message}\n`);
            },
        ])),
    };
});
