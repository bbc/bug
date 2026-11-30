#!/usr/bin/env node
/**
 * Regenerates the "Supported Modules" table in README.md between
 * the <!-- MODULES_START --> and <!-- MODULES_END --> sentinel comments.
 *
 * Modules with status "development", "beta", or "archived" are excluded.
 * Run with --check to verify the README without modifying it.
 */

import { readdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MODULES_DIR = join(ROOT, "src", "modules");
const README_PATH = join(ROOT, "README.md");

const EXCLUDED_STATUSES = new Set(["development", "beta", "archived"]);

const START_SENTINEL = "<!-- MODULES_START -->";
const END_SENTINEL = "<!-- MODULES_END -->";
const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== "--check")) {
    throw new Error("Usage: node scripts/generate-modules-readme.mjs [--check]");
}
const checkOnly = args[0] === "--check";

// Collect and filter modules
const modules = readdirSync(MODULES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
        const jsonPath = join(MODULES_DIR, entry.name, "module.json");
        let mod;
        try {
            mod = JSON.parse(readFileSync(jsonPath, "utf8"));
        } catch (error) {
            throw new Error(`Cannot read module metadata ${jsonPath}: ${error.message}`, { cause: error });
        }
        if (typeof mod?.name !== "string" || typeof mod.description !== "string" || typeof mod.status !== "string") {
            throw new Error(`Module metadata ${jsonPath} must contain string name, description, and status fields`);
        }
        if (EXCLUDED_STATUSES.has(mod.status)) return [];
        return [{ name: mod.name, description: mod.description }];
    })
    .sort((a, b) => a.name.localeCompare(b.name));

// Build the markdown table
const table = [
    "| Module | Description |",
    "|---|---|",
    ...modules.map((m) => `| \`${m.name}\` | ${m.description} |`),
].join("\n");

// Splice into README between sentinels
const original = readFileSync(README_PATH, "utf8");
const startIdx = original.indexOf(START_SENTINEL);
const endIdx = original.indexOf(END_SENTINEL);

if (
    startIdx === -1 ||
    endIdx <= startIdx ||
    startIdx !== original.lastIndexOf(START_SENTINEL) ||
    endIdx !== original.lastIndexOf(END_SENTINEL)
) {
    throw new Error("README.md must contain one ordered pair of MODULES_START / MODULES_END sentinels");
}

// Update the modules table
let readme = original.slice(0, startIdx) + START_SENTINEL + "\n" + table + "\n" + original.slice(endIdx);

// Update the module count in the features list (e.g. "45+ ready-made modules")
const countPattern = /\*\*\d+\+ ready-made modules\*\*/;
if (!countPattern.test(readme)) {
    throw new Error("Could not find the ready-made modules count in README.md");
}
readme = readme.replace(countPattern, `**${modules.length}+ ready-made modules**`);

if (checkOnly) {
    if (readme !== original) {
        console.error("README.md is out of date. Run node scripts/generate-modules-readme.mjs and commit the result.");
        process.exitCode = 1;
    } else {
        console.log(`README.md is up to date with ${modules.length} published modules.`);
    }
} else {
    writeFileSync(README_PATH, readme, "utf8");
    console.log(`Updated README.md with ${modules.length} published modules.`);
}
