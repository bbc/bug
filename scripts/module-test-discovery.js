const fs = require("fs");
const path = require("path");

const modulesRoot = path.resolve(__dirname, "../src/modules");

function hasTestFiles(dirPath) {
    const stack = [dirPath];

    while (stack.length > 0) {
        const current = stack.pop();
        for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
            if (entry.name === "node_modules" || entry.name.startsWith(".")) {
                continue;
            }

            const fullPath = path.join(current, entry.name);
            if (entry.isDirectory()) {
                stack.push(fullPath);
            } else if (entry.isFile() && /\.(test|spec)\.[cm]?[jt]sx?$/.test(entry.name)) {
                return true;
            }
        }
    }

    return false;
}

function discoverModules() {
    return fs
        .readdirSync(modulesRoot, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
        .map((entry) => {
            const moduleName = entry.name;
            const containerPath = path.join(modulesRoot, moduleName, "container");
            if (!fs.existsSync(containerPath)) {
                return { moduleName, containerPath, status: "no-container" };
            }

            const packagePath = path.join(containerPath, "package.json");
            let pkg;
            if (fs.existsSync(packagePath)) {
                try {
                    pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));
                } catch (error) {
                    throw new Error(`Cannot read module manifest ${packagePath}: ${error.message}`, { cause: error });
                }
            }

            if (!hasTestFiles(containerPath)) {
                return { moduleName, containerPath, status: "no-tests" };
            }

            const missing = [];
            if (typeof pkg?.scripts?.test !== "string" || !pkg.scripts.test.trim()) {
                missing.push("package.json test script");
            }
            if (!fs.existsSync(path.join(containerPath, "Dockerfile.test"))) {
                missing.push("Dockerfile.test");
            }

            return { moduleName, containerPath, status: missing.length ? "invalid" : "testable", missing };
        })
        .sort((a, b) => a.moduleName.localeCompare(b.moduleName));
}

function getTestableModules(modules) {
    const invalid = modules.filter((module) => module.status === "invalid");
    if (invalid.length) {
        throw new Error(
            `Modules with tests have incomplete configuration: ${invalid
                .map((module) => `${module.moduleName} (missing ${module.missing.join(", ")})`)
                .join("; ")}`
        );
    }
    return modules.filter((module) => module.status === "testable");
}

module.exports = { discoverModules, getTestableModules };
