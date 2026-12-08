"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const [moduleName, ...extraArgs] = process.argv.slice(2);

if (!moduleName || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(moduleName) || extraArgs.length) {
    console.error("Usage: npm run test:device -- <module-name>");
    process.exitCode = 1;
} else {
    const moduleDir = path.join(root, "src", "modules", moduleName);
    const dockerfile = path.join(moduleDir, "container", "Dockerfile.test");
    const deviceTests = path.join(moduleDir, "device-tests");
    const jestConfig = path.join(deviceTests, "jest.config.cjs");
    const shared = path.join(root, "scripts", "device-test");

    if (!fs.existsSync(dockerfile) || !fs.existsSync(jestConfig)) {
        console.error(`Device tests are not configured for module "${moduleName}".`);
        process.exitCode = 1;
    } else if (!process.stdin.isTTY || !process.stdout.isTTY) {
        console.error("Device tests require an interactive terminal.");
        process.exitCode = 1;
    } else {
        const image = `bug-${moduleName}-device-test`;
        const runDocker = (args) => {
            const result = spawnSync("docker", args, { cwd: root, stdio: "inherit" });
            if (result.error) {
                console.error(`Failed to run Docker: ${result.error.message}`);
                return 1;
            }
            if (result.status === null) {
                console.error(`Docker was interrupted${result.signal ? ` by ${result.signal}` : ""}.`);
                return 1;
            }
            return result.status;
        };

        const buildStatus = runDocker(["build", "-f", dockerfile, "-t", image, root]);
        process.exitCode =
            buildStatus ||
            runDocker([
                "run",
                "--rm",
                "-it",
                "-v",
                `${deviceTests}:/home/node/module/device-tests:ro`,
                "-v",
                `${shared}:/home/node/module/device-test-shared:ro`,
                image,
                "npx",
                "jest",
                "--runInBand",
                "--noStackTrace",
                "--config",
                "./device-tests/jest.config.cjs",
            ]);
    }
}
