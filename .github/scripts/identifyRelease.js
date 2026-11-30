#!/usr/bin/env node

const fs = require("fs");
const { execFileSync } = require("child_process");

function git(...args) {
    return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function output(name, value) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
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
}

try {
    main();
} catch (error) {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
}
