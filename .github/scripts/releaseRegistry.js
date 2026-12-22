#!/usr/bin/env node

const crypto = require("crypto");
const fs = require("fs");
const { execFileSync } = require("child_process");
const { setTimeout: delay } = require("node:timers/promises");

const repository = (process.env.GITHUB_REPOSITORY || "").toLowerCase();
const actor = process.env.GITHUB_ACTOR;
const githubToken = process.env.GITHUB_TOKEN;
const version = process.env.RELEASE_VERSION;
const commit = process.env.RELEASE_SHA;
const accept = [
    "application/vnd.oci.image.index.v1+json",
    "application/vnd.oci.image.manifest.v1+json",
    "application/vnd.docker.distribution.manifest.list.v2+json",
    "application/vnd.docker.distribution.manifest.v2+json",
].join(", ");

function git(...args) {
    return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function pushTag(tagRef) {
    const token = process.env.RELEASE_PR_TOKEN;
    if (!token) throw new Error("RELEASE_PR_TOKEN is required to push release tags");
    const basic = Buffer.from(`x-access-token:${token}`).toString("base64");
    execFileSync("git", ["push", "origin", tagRef], {
        encoding: "utf8",
        env: {
            ...process.env,
            GIT_CONFIG_COUNT: "1",
            GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
            GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
        },
    });
}

function hash(bytes) {
    return `sha256:${crypto.createHash("sha256").update(bytes).digest("hex")}`;
}

async function main() {
    const operation = process.argv[2];
    if (!["check-stage", "publish", "check-version"].includes(operation) || process.argv.length !== 3) {
        throw new Error("Usage: node .github/scripts/releaseRegistry.js <check-stage|publish|check-version>");
    }
    if (!/^[a-z0-9._-]+\/[a-z0-9._-]+$/.test(repository) || !actor || !githubToken) {
        throw new Error("GITHUB_REPOSITORY, GITHUB_ACTOR and GITHUB_TOKEN are required");
    }
    if (!/^\d+\.\d+\.\d+$/.test(version || "")) {
        throw new Error("RELEASE_VERSION must be a stable semantic version");
    }
    if (operation !== "check-version" && !/^[0-9a-f]{40}$/.test(commit || "")) {
        throw new Error("RELEASE_SHA must be a full commit SHA");
    }

    const query = new URLSearchParams({ service: "ghcr.io", scope: `repository:${repository}:pull,push` });
    const auth = await fetch(`https://ghcr.io/token?${query}`, {
        headers: { Authorization: `Basic ${Buffer.from(`${actor}:${githubToken}`).toString("base64")}` },
    });
    if (!auth.ok) throw new Error(`GHCR authentication failed: HTTP ${auth.status}`);
    const { token } = await auth.json();
    if (!token) throw new Error("GHCR did not return an access token");
    const headers = { Authorization: `Bearer ${token}`, Accept: accept };
    const url = `https://ghcr.io/v2/${repository}`;

    async function manifest(ref) {
        const response = await fetch(`${url}/manifests/${ref}`, { headers });
        if (response.status === 404) return null;
        if (!response.ok) throw new Error(`Cannot read image ${ref}: HTTP ${response.status}`);
        const bytes = Buffer.from(await response.arrayBuffer());
        const digest = response.headers.get("docker-content-digest");
        if (!digest || digest !== hash(bytes)) throw new Error(`Invalid manifest digest for ${ref}`);
        const mediaType = response.headers.get("content-type")?.split(";")[0];
        if (!accept.split(", ").includes(mediaType))
            throw new Error(`Unsupported manifest type for ${ref}: ${mediaType}`);
        return { bytes, digest, mediaType, data: JSON.parse(bytes.toString("utf8")) };
    }

    async function labels(image) {
        let platform = image;
        if (image.data.manifests) {
            const amd64 = image.data.manifests.find(
                (item) => item.platform?.os === "linux" && item.platform?.architecture === "amd64"
            );
            if (!amd64) throw new Error("Image has no linux/amd64 manifest");
            platform = await manifest(amd64.digest);
            if (!platform || platform.digest !== amd64.digest) throw new Error("Image platform manifest is missing");
        }
        const digest = platform.data.config?.digest;
        if (!/^sha256:[0-9a-f]{64}$/.test(digest || "")) throw new Error("Image has an invalid config digest");
        const response = await fetch(`${url}/blobs/${digest}`, { headers });
        if (!response.ok) throw new Error(`Cannot read image configuration: HTTP ${response.status}`);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (hash(bytes) !== digest) throw new Error("Image configuration digest does not match");
        return JSON.parse(bytes.toString("utf8")).config?.Labels || {};
    }

    async function put(ref, image) {
        const response = await fetch(`${url}/manifests/${ref}`, {
            method: "PUT",
            headers: { ...headers, "Content-Type": image.mediaType },
            body: image.bytes,
        });
        if (!response.ok) throw new Error(`Cannot publish image ${ref}: HTTP ${response.status}`);
        let result;
        for (const wait of [0, 1000, 2000, 4000]) {
            if (wait) await delay(wait);
            result = await manifest(ref);
            if (result?.digest === image.digest) return;
        }
        throw new Error(
            `Image ${ref} did not retain the expected digest (${image.digest}); observed ${result?.digest ?? "no manifest"}`
        );
    }

    const latest = await manifest("latest");
    if (!latest) throw new Error("Cannot verify GHCR access: the existing latest image is missing");
    if (operation === "check-version") {
        if (await manifest(version)) throw new Error(`Image tag ${version} already exists`);
        console.log(`Image tag ${version} is available.`);
        return;
    }

    const staging = await manifest(`sha-${commit}`);
    const existing = await manifest(version);
    if (existing && (!staging || existing.digest !== staging.digest)) {
        throw new Error(`Image tag ${version} conflicts with the staged release`);
    }
    if (staging) {
        const imageLabels = await labels(staging);
        if (imageLabels["org.opencontainers.image.revision"] !== commit || imageLabels.version !== version) {
            throw new Error("Staged image does not identify the expected release commit and version");
        }
    }
    if (operation === "check-stage") {
        fs.appendFileSync(process.env.GITHUB_OUTPUT, `exists=${Boolean(staging)}\n`);
        console.log(staging ? `Reusing staged image ${staging.digest}.` : "No staged image exists.");
        return;
    }
    if (!staging) throw new Error("Staged release image is missing");

    const tag = `v${version}`;
    const tagRef = `refs/tags/${tag}`;
    if (!git("tag", "--list", tag)) {
        git(
            "-c",
            "user.name=github-actions[bot]",
            "-c",
            "user.email=41898282+github-actions[bot]@users.noreply.github.com",
            "tag",
            "-a",
            tag,
            commit,
            "-m",
            `image-digest: ${staging.digest}`
        );
    }
    if (
        git("cat-file", "-t", tagRef) !== "tag" ||
        git("rev-parse", `${tagRef}^{commit}`) !== commit ||
        git("for-each-ref", "--format=%(contents)", tagRef) !== `image-digest: ${staging.digest}`
    ) {
        throw new Error(`Git tag ${tag} conflicts with the release commit or image digest`);
    }
    const tagObject = git("rev-parse", tagRef);
    const remoteTag = git("ls-remote", "--refs", "origin", tagRef).split(/\s+/)[0];
    if (remoteTag && remoteTag !== tagObject) throw new Error(`Remote Git tag ${tag} conflicts with the release`);
    if (!remoteTag) pushTag(tagRef);
    if (git("ls-remote", "--refs", "origin", tagRef).split(/\s+/)[0] !== tagObject) {
        throw new Error(`Remote Git tag ${tag} does not match the release`);
    }

    if (!existing) await put(version, staging);
    const currentLatest = await manifest("latest");
    if (!currentLatest) throw new Error("Latest image disappeared during publication");
    const latestVersion = (await labels(currentLatest)).version;
    if (!/^\d+\.\d+\.\d+$/.test(latestVersion || "")) throw new Error("Latest image has no valid version label");
    const a = version.split(".").map(BigInt);
    const b = latestVersion.split(".").map(BigInt);
    const comparison = a.findIndex((part, index) => part !== b[index]);
    if (comparison < 0 && currentLatest.digest !== staging.digest) {
        throw new Error(`Latest image already claims version ${version} with a different digest`);
    }
    if (comparison >= 0 && a[comparison] > b[comparison]) await put("latest", staging);
    if (comparison >= 0 && a[comparison] < b[comparison]) {
        console.log(`Keeping newer latest image ${latestVersion}.`);
    }
    const changed = !remoteTag || !existing || (comparison >= 0 && a[comparison] > b[comparison]);
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
    console.log(`Release ${version} points to ${commit} and ${staging.digest}.`);
}

main().catch((error) => {
    console.error(`Release registry operation failed: ${error.message}`);
    process.exitCode = 1;
});
