#!/usr/bin/env node

const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const root = process.cwd();

function git(cwd, ...args) {
    return execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }).trim();
}

function main() {
    if (process.env.GITHUB_EVENT_NAME === "merge_group") {
        throw new Error("Intentional merge queue failure for isolated validation");
    }
    const [base, head] = process.argv.slice(2);
    if (process.argv.length !== 4 || !/^[0-9a-f]{40}$/.test(base || "") || !/^[0-9a-f]{40}$/.test(head || "")) {
        throw new Error("Usage: node .github/scripts/verifyRelease.js <base SHA> <head SHA>");
    }
    if (git(root, "rev-parse", "HEAD") !== head) {
        throw new Error("HEAD must be the specified commit");
    }
    git(root, "merge-base", "--is-ancestor", base, head);

    const markerChanged = Boolean(git(root, "diff", "--name-only", base, head, "--", ".github/release.json"));
    const baseVersion = JSON.parse(git(root, "show", `${base}:package.json`)).version;
    const headVersion = JSON.parse(git(root, "show", `${head}:package.json`)).version;
    if (!markerChanged && baseVersion === headVersion) {
        console.log("No release metadata changes to verify.");
        return;
    }
    if (!markerChanged || baseVersion === headVersion) {
        throw new Error("App version and release metadata must change together");
    }
    if (git(root, "rev-parse", `${head}^1`) !== base) {
        throw new Error("A release must be the only commit applied to its tested base");
    }

    const release = JSON.parse(git(root, "show", `${head}:.github/release.json`));
    if (!/^[0-9a-f]{40}$/.test(release.base || "") || release.source !== base) {
        throw new Error("Release metadata must identify the exact tested source and baseline");
    }

    const temp = fs.mkdtempSync(path.join(os.tmpdir(), "bug-release-"));
    const worktree = path.join(temp, "source");
    let added = false;
    try {
        git(root, "worktree", "add", "--detach", worktree, base);
        added = true;
        execFileSync(process.execPath, [path.join(root, ".github/scripts/prepareRelease.js"), base], {
            cwd: worktree,
            stdio: "inherit",
            env: { ...process.env, VERIFY_RELEASE_COMMIT: head },
        });
        git(worktree, "add", "--all", "--force");
        if (git(worktree, "write-tree") !== git(root, "rev-parse", `${head}^{tree}`)) {
            throw new Error("Release commit differs from generated output");
        }
    } finally {
        if (added) git(root, "worktree", "remove", "--force", worktree);
        fs.rmSync(temp, { recursive: true, force: true });
    }
    console.log(`Release ${headVersion} verified against source ${base}.`);
}

try {
    main();
} catch (error) {
    console.error(`Release verification failed: ${error.message}`);
    process.exitCode = 1;
}
