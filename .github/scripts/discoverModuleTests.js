const fs = require("fs");
const { spawnSync } = require("child_process");
const { discoverModules, getTestableModules } = require("../../scripts/module-test-discovery");

function git(args, allowedStatuses = [0]) {
    const result = spawnSync("git", args, { encoding: "utf8" });
    if (result.error || !allowedStatuses.includes(result.status)) {
        throw new Error(`git ${args.join(" ")} failed: ${result.error?.message || result.stderr || result.status}`);
    }
    return result;
}

const head = process.env.HEAD_SHA;
const eventName = process.env.GITHUB_EVENT_NAME;
if (!/^[0-9a-f]{40}$/i.test(head || "")) {
    throw new Error("HEAD_SHA must be a full commit SHA");
}
const checkedOutHead = git(["rev-parse", "HEAD"]).stdout.trim();
if (checkedOutHead !== head) {
    throw new Error(`Checked out ${checkedOutHead}, expected ${head}`);
}

let runAll = eventName === "workflow_dispatch";
let changedFiles = [];
if (!runAll) {
    if (eventName !== "push" && eventName !== "pull_request" && eventName !== "merge_group") {
        throw new Error(`Unsupported event: ${eventName}`);
    }
    const base = process.env.BASE_SHA;
    if (!/^[0-9a-f]{40}$/i.test(base || "")) {
        throw new Error("BASE_SHA must be a full commit SHA");
    }

    if (/^0+$/.test(base) || git(["rev-parse", "--verify", "--quiet", `${base}^{commit}`], [0, 1]).status === 1) {
        console.log(`Base commit ${base} is unavailable; testing all modules.`);
        runAll = true;
    } else if (git(["merge-base", "--is-ancestor", base, head], [0, 1]).status === 1) {
        console.log(`Base commit ${base} is not an ancestor of ${head}; testing all modules.`);
        runAll = true;
    } else {
        changedFiles = git(["diff", "--no-renames", "--name-only", "-z", base, head])
            .stdout.split("\0")
            .filter(Boolean);
        runAll = changedFiles.some(
            (file) =>
                file.startsWith("src/server/core/") ||
                [
                    "scripts/module-test-discovery.js",
                    ".github/scripts/discoverModuleTests.js",
                    ".github/workflows/test-module-container.yml",
                    ".github/workflows/ci.yml",
                ].includes(file)
        );
    }
}

const changedModules = new Set(
    changedFiles.map((file) => file.match(/^src\/modules\/([^/]+)(?:\/|$)/)?.[1]).filter(Boolean)
);
const modules = discoverModules();
const selected = modules.filter((module) => runAll || changedModules.has(module.moduleName));
const testable = getTestableModules(selected);
const knownModules = new Set(modules.map((module) => module.moduleName));
const removed = [...changedModules].filter((moduleName) => !knownModules.has(moduleName)).sort();

const lines = [
    `Selection: ${runAll ? "all modules" : "changed modules"}`,
    `Container tests selected (${testable.length}): ${testable.map((module) => module.moduleName).join(", ") || "none"}`,
    `No container tests: ${
        selected
            .filter((module) => module.status === "no-tests")
            .map((module) => module.moduleName)
            .join(", ") || "none"
    }`,
    `No container (not applicable): ${
        selected
            .filter((module) => module.status === "no-container")
            .map((module) => module.moduleName)
            .join(", ") || "none"
    }`,
    `Removed modules: ${removed.join(", ") || "none"}`,
];
console.log(lines.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `## Module container test discovery\n\n${lines.map((line) => `- ${line}`).join("\n")}\n`
    );
}

const matrix = testable.map((module) => ({ module: module.moduleName }));
fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    `matrix=${JSON.stringify(matrix)}\nhas_modules=${matrix.length > 0}\nmodule_count=${matrix.length}\n`
);
