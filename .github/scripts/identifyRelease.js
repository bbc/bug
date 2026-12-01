#!/usr/bin/env node

const fs = require("fs");
const { execFileSync } = require("child_process");

function git(...args) {
    return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function output(name, value) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

function releaseUpgrades(release) {
    const parent = git("rev-parse", `${release}^1`);
    const files = git("diff-tree", "--no-commit-id", "--name-only", "-r", release).split("\n");
    const upgrades = [];
    const appVersion = JSON.parse(git("show", `${release}:package.json`)).version;
    const previousAppVersion = JSON.parse(git("show", `${parent}:package.json`)).version;

    if (appVersion !== previousAppVersion) {
        upgrades.push(`- upgraded bug-app to ${appVersion}`);
    }

    for (const file of files) {
        const match = /^src\/modules\/([^/]+)\/module\.json$/.exec(file);
        if (!match) continue;

        const previousVersion = JSON.parse(git("show", `${parent}:${file}`)).version;
        const version = JSON.parse(git("show", `${release}:${file}`)).version;
        if (version !== previousVersion) {
            upgrades.push(`- upgraded ${match[1]} module to ${version}`);
        }
    }

    return `\\n${upgrades.join("\\n")}`;
}

function main() {
    const version = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
    output("main", git("rev-parse", "HEAD"));
    output("version", version);
    output("image", `ghcr.io/${process.env.GITHUB_REPOSITORY.toLowerCase()}`);

    if (!fs.existsSync(".github/release.json")) return;

    const release = git("log", "--first-parent", "-1", "--format=%H", "--", ".github/release.json");
    if (!/^[0-9a-f]{40}$/.test(release)) {
        throw new Error("Cannot find the release metadata commit.");
    }
    const releaseVersion = JSON.parse(git("show", `${release}:package.json`)).version;
    if (releaseVersion !== version) {
        throw new Error("Current version differs from the last release metadata commit.");
    }
    output("release", release);
    output("upgrades", releaseUpgrades(release));
}

try {
    main();
} catch (error) {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
}
