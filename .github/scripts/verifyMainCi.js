#!/usr/bin/env node

const fs = require("node:fs");

const repository = process.env.GITHUB_REPOSITORY;
const token = process.env.GITHUB_TOKEN;
const mainSha = process.env.MAIN_SHA;
const releaseSha = process.env.RELEASE_SHA;

function setReady(ready) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `ready=${ready}\n`);
}

function notReady(message) {
    console.log(`::notice::${message}`);
    setReady(false);
}

async function api(path) {
    const response = await fetch(`https://api.github.com/repos/${repository}${path}`, {
        headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`,
            "X-GitHub-Api-Version": "2022-11-28",
        },
    });
    if (!response.ok) throw new Error(`GitHub API request ${path} failed: HTTP ${response.status}`);
    return response.json();
}

async function paginate(path, select) {
    const results = [];
    for (let page = 1; ; page++) {
        const separator = path.includes("?") ? "&" : "?";
        const batch = select(await api(`${path}${separator}per_page=100&page=${page}`));
        results.push(...batch);
        if (batch.length < 100) return results;
    }
}

async function passed(sha) {
    const runs = await paginate(`/actions/workflows/ci.yml/runs?event=push&head_sha=${sha}`, (data) => data.workflow_runs);
    const latest = runs
        .filter((run) => run.head_sha === sha && run.head_branch === "main")
        .sort((a, b) => Date.parse(b.run_started_at || b.created_at) - Date.parse(a.run_started_at || a.created_at))[0];
    return latest?.status === "completed" && latest.conclusion === "success";
}

async function main() {
    const rules = await paginate("/rules/branches/main", (data) => data);
    const strictRequired = rules.some(
        (rule) =>
            rule.type === "required_status_checks" &&
            rule.parameters?.strict_required_status_checks_policy === true &&
            rule.parameters.required_status_checks?.some((check) => check.context === "required")
    );
    if (!strictRequired) {
        throw new Error("Main must require the 'required' check on up-to-date branches before releases can run.");
    }

    const currentMain = (await api("/branches/main")).commit.sha;
    if (currentMain !== mainSha) {
        return notReady("Main advanced during release reconciliation; a later CI run will handle it.");
    }
    if (!(await passed(mainSha))) return notReady(`Waiting for successful main CI on ${mainSha}.`);
    if (releaseSha && !(await passed(releaseSha))) {
        throw new Error(`Release commit ${releaseSha} has not passed main CI.`);
    }
    setReady(true);
}

main().catch((error) => {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
});
