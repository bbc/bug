const { isDeepStrictEqual } = require("node:util");
const updateVideoProfile = require("@utils/mpegencodevideoprofile-update");
const { definitions, buildCases } = require("./video-profile-cases");

function jsonEqual(left, right) {
    return isDeepStrictEqual(
        JSON.parse(JSON.stringify({ value: left })),
        JSON.parse(JSON.stringify({ value: right }))
    );
}

module.exports = ({ deviceTest, selectedService, read, token, selection }) => {
    const fields = ["codec", "cparams", "latency", "bitrate", "resolution", "bitDepth", "gop"];
    const plan = selection?.videoCases || definitions().map(({ name }) => ({ name, reason: "write tests not enabled" }));
    let original;
    let cases;

    async function readProfile() {
        const profiles = await read("videoProfile/GetVideoProfiles");
        const profile = profiles.find((item) => item.key === selection.videoProfile.key);
        if (!profile?.value) throw new Error("The selected video profile is unavailable.");
        return profile;
    }

    beforeAll(async () => {
        if (!selection) return;
        original = selection.videoProfile;
        const constraints = await import("../utils/mpeg-video-constraints.mjs");
        cases = buildCases(original, constraints);
        const actualPlan = cases.map(({ name, reason }) => ({ name, reason }));
        if (!jsonEqual(actualPlan, plan)) throw new Error("Video profile test options changed after selection.");
        console.log(
            `Testing video profile ${JSON.stringify(original.key)}; original settings: ` +
            JSON.stringify(Object.fromEntries(fields.map((field) => [field, original.value[field]])))
        );
    });

    async function restore(candidate) {
        const current = await readProfile();
        const restored = structuredClone(current);
        let changed = false;
        for (const field of fields) {
            if (jsonEqual(current.value[field], original.value[field])) continue;
            if (!jsonEqual(current.value[field], candidate.value[field])) {
                throw new Error(`The profile's ${field} changed unexpectedly; it was not overwritten.`);
            }
            restored.value[field] = structuredClone(original.value[field]);
            changed = true;
        }
        if (!changed) return;
        await updateVideoProfile(restored);
        const verified = await readProfile();
        if (fields.some((field) => !jsonEqual(verified.value[field], original.value[field]))) {
            throw new Error("Restored profile was not confirmed.");
        }
    }

    for (const { name, reason } of plan) {
        deviceTest(`video profile ${name}${reason ? ` (${reason})` : ""}`, async () => {
            const candidate = cases.find((entry) => entry.name === name)?.candidate;
            if (!candidate) throw new Error(`Video profile test option ${name} is unavailable.`);
            const currentService = await selectedService();
            const current = await readProfile();
            if (currentService.value.video?.profile?.id !== original.key || fields.some(
                (field) => !jsonEqual(current.value[field], original.value[field])
            )) {
                throw new Error("The selected video profile changed before the test; no write was attempted.");
            }
            let testError;
            let restoreError;
            try {
                const pending = structuredClone(current);
                for (const field of fields) {
                    pending.value[field] = structuredClone(candidate.value[field]);
                }
                await updateVideoProfile(pending);
                const updated = await readProfile();
                for (const field of fields) expect(updated.value[field]).toEqual(candidate.value[field]);
            } catch (error) {
                testError = error;
            } finally {
                try {
                    await restore(candidate);
                } catch (error) {
                    restoreError = error;
                }
            }
            const redact = (error) => error.message.split(token).join("[redacted]");
            if (restoreError) {
                throw new Error(
                    `${testError ? `${name} failed: ${redact(testError)}. ` : `${name}: `}` +
                    `Could not confirm video profile restoration: ${redact(restoreError)} ` +
                    `Check profile ${JSON.stringify(original.key)} and restore its original settings manually.`
                );
            }
            if (testError) throw new Error(`${name} failed; original video profile verified: ${redact(testError)}`);
        }, 120000, !reason);
    }
};
