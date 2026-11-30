#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

function git(...args) {
    return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function isRuntimeFile(file) {
    if (
        file.endsWith(".md") ||
        /(^|\/)(__tests__|tests|test|fixtures|\.storybook)(\/|$)/.test(file) ||
        /\.(test|spec|stories)\.[^/]+$/.test(file) ||
        /(^|\/)(Dockerfile\.test|jest[^/]*\.config\.[^/]+)$/.test(file)
    ) {
        return false;
    }

    return (
        file === ".dockerignore" ||
        file === ".npmrc" ||
        file === "package.json" ||
        file === "package-lock.json" ||
        file.startsWith("config/default/") ||
        file.startsWith("src/")
    );
}

function bump(version, file) {
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
    if (!match || !Number.isSafeInteger(Number(match[3])) || Number(match[3]) >= Number.MAX_SAFE_INTEGER) {
        throw new Error(`Invalid version in ${file}: ${version}`);
    }
    return `${match[1]}.${match[2]}.${Number(match[3]) + 1}`;
}

function readJson(file) {
    const text = fs.readFileSync(file, "utf8");
    return { data: JSON.parse(text), text };
}

function serializeJson(data, original) {
    const indent = original.match(/\n([ \t]+)"/)?.[1] || "    ";
    return JSON.stringify(data, null, indent) + (original.endsWith("\n") ? "\n" : "");
}

function releaseBaseline(version) {
    const tag = `refs/tags/v${version}`;
    const taggedCommit = git("rev-parse", "--verify", `${tag}^{commit}`);
    if (version === "3.1.93" && taggedCommit === "f5b3a63141f54e5dff9757277ffd36fabaa0347b") {
        return "5433a0bbe5ebcac7d1698e8c5ab58e75495fe03a";
    }

    const taggedVersion = JSON.parse(git("show", `${taggedCommit}:package.json`)).version;
    if (taggedVersion !== version) {
        throw new Error(`Tag v${version} points to package version ${taggedVersion}`);
    }
    return taggedCommit;
}

function changelog(file, version, commits, moduleName) {
    const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "## Changelog\n\n";
    if (!/^## Changelog(?:\r?\n|$)/.test(existing)) {
        throw new Error(`Invalid changelog heading in ${file}`);
    }
    if (existing.includes(`### version ${version}\n`)) {
        throw new Error(`Version ${version} already exists in ${file}`);
    }
    const lines = commits.map(({ hash, date, subject }) => {
        const prefix = moduleName ? `[${moduleName}] ` : "";
        const description = prefix && subject.startsWith(prefix) ? subject.slice(prefix.length) : subject;
        return `- ${date}: ${description} ([${hash.slice(0, 7)}](https://github.com/bbc/bug/commit/${hash}))`;
    });
    const section = `### version ${version}\n\n${lines.join("\n")}\n\n`;
    return existing.replace(/^## Changelog\s*/, `## Changelog\n\n${section}`);
}

function main() {
    const [base, head] = process.argv.slice(2);
    if (process.argv.length !== 4 || !/^[0-9a-f]{40}$/.test(base || "") || !/^[0-9a-f]{40}$/.test(head || "")) {
        throw new Error("Usage: node .github/scripts/prepareRelease.js <base SHA> <head SHA>");
    }
    if (git("rev-parse", "HEAD") !== head) {
        throw new Error("HEAD must be the specified release source SHA");
    }
    if (git("status", "--porcelain", "--untracked-files=all")) {
        throw new Error("Release preparation requires a clean working tree");
    }
    if (!git("rev-list", "--first-parent", head).split("\n").includes(base)) {
        throw new Error("The release baseline must be on the source commit's first-parent history");
    }
    const root = readJson("package.json");
    const nextVersion = bump(root.data.version, "package.json");
    const expectedBaseline = releaseBaseline(root.data.version);
    if (base !== expectedBaseline) {
        throw new Error(`Expected release baseline ${expectedBaseline}, got ${base}`);
    }

    const hashes = git("rev-list", "--first-parent", `${base}..${head}`).split("\n").filter(Boolean);
    const commits = [];
    const modules = new Map();
    for (const hash of hashes) {
        const parent = git("rev-parse", `${hash}^1`);
        const files = git("diff", "--no-renames", "--name-only", "-z", parent, hash).split("\0").filter(isRuntimeFile);
        if (!files.length) continue;

        const [date, subject] = git("show", "-s", "--format=%cs%x00%s", hash).split("\0");
        const commit = { hash, date, subject };
        commits.push(commit);
        const names = new Set(files.map((file) => /^src\/modules\/([^/]+)\//.exec(file)?.[1]).filter(Boolean));
        for (const name of names) {
            if (!modules.has(name)) modules.set(name, []);
            modules.get(name).push(commit);
        }
    }

    if (!commits.length) {
        console.log("No runtime changes in this batch.");
        return;
    }

    const client = readJson("src/client/package.json");
    const lock = readJson("package-lock.json");
    const version = root.data.version;
    if (
        client.data.version !== version ||
        lock.data.version !== version ||
        lock.data.packages?.[""]?.version !== version ||
        lock.data.packages?.["src/client"]?.version !== version
    ) {
        throw new Error("Root, client and lockfile versions must match before preparing a release");
    }
    if (git("tag", "--list", `v${nextVersion}`)) {
        const verifyTarget = process.env.VERIFY_RELEASE_COMMIT;
        if (
            !/^[0-9a-f]{40}$/.test(verifyTarget || "") ||
            git("rev-parse", `refs/tags/v${nextVersion}^{commit}`) !== verifyTarget
        ) {
            throw new Error(`Git tag v${nextVersion} already exists`);
        }
    }
    root.data.version = nextVersion;
    client.data.version = nextVersion;
    lock.data.version = nextVersion;
    lock.data.packages[""].version = nextVersion;
    lock.data.packages["src/client"].version = nextVersion;

    const changes = new Map([
        ["package.json", serializeJson(root.data, root.text)],
        ["src/client/package.json", serializeJson(client.data, client.text)],
        ["package-lock.json", serializeJson(lock.data, lock.text)],
        ["CHANGELOG.md", changelog("CHANGELOG.md", nextVersion, commits)],
        [".github/release.json", `${JSON.stringify({ base, source: head }, null, 4)}\n`],
    ]);

    for (const [name, moduleCommits] of modules) {
        const directory = path.join("src/modules", name);
        if (!fs.existsSync(directory)) {
            console.log(`Module ${name} was removed; recording its changes in the app changelog only.`);
            continue;
        }
        const manifest = path.join(directory, "module.json");
        const module = readJson(manifest);
        const moduleVersion = bump(module.data.version, manifest);
        module.data.version = moduleVersion;
        changes.set(manifest, serializeJson(module.data, module.text));
        const log = path.join(directory, "CHANGELOG.md");
        changes.set(log, changelog(log, moduleVersion, moduleCommits, name));
        console.log(`Module ${name}: ${moduleVersion} (${moduleCommits.length} commits)`);
    }

    for (const [file, content] of changes) fs.writeFileSync(file, content);
    console.log(`Prepared app ${nextVersion} from ${base}..${head} (${commits.length} commits).`);
}

try {
    main();
} catch (error) {
    console.error(`Release preparation failed: ${error.message}`);
    process.exitCode = 1;
}
