const { isDeepStrictEqual } = require("node:util");
const { buildAudioCases } = require("./audio-cases");
const updateService = require("@utils/mpegencoderservice-update");

function jsonEqual(left, right) {
    return isDeepStrictEqual(
        JSON.parse(JSON.stringify({ value: left })),
        JSON.parse(JSON.stringify({ value: right }))
    );
}

module.exports = ({ deviceTest, selectedService, read, token, selection }) => {
    const plan = selection?.audioPlan || buildAudioCases(null, null, []);

    function checkOriginals(audios) {
        if (!Array.isArray(audios)) throw new Error("Audio configuration is unavailable.");
        const temporary = audios.filter((audio) => audio?.main?.uid === plan.base.main.uid);
        const others = audios.filter((audio) => audio?.main?.uid !== plan.base.main.uid);
        if (temporary.length > 1 || !jsonEqual(others, plan.original)) {
            throw new Error("The audio configuration changed unexpectedly; it was not overwritten.");
        }
        return temporary[0];
    }

    async function writeAudios(service, audios) {
        const pending = structuredClone(service);
        pending.value.audios = audios;
        await updateService(pending);
    }

    function controlledAudio(audio) {
        const main = audio?.main;
        const source = main?.source?.embedded;
        return {
            pid: main?.destination?.ts?.pid,
            passthrough: main?.passthrough,
            profile: main?.profile?.id,
            codec: source?.codec,
            channels: source?.channels,
            channelMode: source?.channelMode,
            channelMapping: source?.channelMapping,
            depdec: source?.depdec,
        };
    }

    async function restore(candidate) {
        const current = await selectedService();
        const temporary = checkOriginals(current.value.audios);
        if (!temporary) return;
        if (!jsonEqual(controlledAudio(temporary), controlledAudio(plan.base)) &&
            !jsonEqual(controlledAudio(temporary), controlledAudio(candidate))) {
            throw new Error("The temporary audio changed unexpectedly; it was not removed.");
        }
        await writeAudios(current, current.value.audios.filter((audio) => audio?.main?.uid !== plan.base.main.uid));
        const verified = await selectedService();
        if (!jsonEqual(verified.value.audios, plan.original)) throw new Error("Restored audio was not confirmed.");
    }

    function checkAudio(actual, expected) {
        expect(actual).toBeDefined();
        expect(actual.main.uid).toBe(expected.main.uid);
        expect(actual.main.destination.ts.pid).toBe(expected.main.destination.ts.pid);
        expect(actual.main.passthrough).toBe(expected.main.passthrough);
        expect(actual.main.profile.id).toEqual(expected.main.profile.id);
        const source = actual.main.source.embedded;
        const expectedSource = expected.main.source.embedded;
        for (const field of ["codec", "channels", "channelMode", "channelMapping", "depdec"]) {
            expect(source[field]).toEqual(expectedSource[field]);
        }
    }

    if (selection && plan.base) {
        process.stderr.write(`Original audio for service ${JSON.stringify(selection.key)}: ${JSON.stringify(plan.original)}\n`);
    }
    for (const { name, reason, candidate } of plan.cases) {
        deviceTest(`${name}${reason ? ` (${reason})` : ""}`, async () => {
            const current = await selectedService();
            if (!jsonEqual(current.value.audios, plan.original)) {
                throw new Error("The audio configuration changed since selection; no write was attempted.");
            }
            if (current.value.video?.profile?.id !== selection.videoProfile.key) {
                throw new Error("The selected video profile changed; no audio write was attempted.");
            }
            const videoProfile = (await read("videoProfile/GetVideoProfiles"))
                .find((profile) => profile.key === selection.videoProfile.key);
            if (videoProfile?.value?.latency !== selection.videoProfile.value.latency) {
                throw new Error("Video profile latency changed or is unavailable; no audio write was attempted.");
            }
            const profileId = candidate.main.profile.id.value;
            if (profileId && !(await read("audioProfile/GetAudioProfiles")).some((profile) => profile.key === profileId)) {
                throw new Error("The selected audio profile is no longer available; no write was attempted.");
            }
            let testError;
            let restoreError;
            try {
                await writeAudios(current, [...current.value.audios, structuredClone(plan.base)]);
                const added = await selectedService();
                checkAudio(checkOriginals(added.value.audios), plan.base);
                if (!jsonEqual(candidate, plan.base)) {
                    const updated = added.value.audios.map((audio) =>
                        audio?.main?.uid === plan.base.main.uid ? structuredClone(candidate) : audio
                    );
                    await writeAudios(added, updated);
                    const result = await selectedService();
                    checkAudio(checkOriginals(result.value.audios), candidate);
                }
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
                    `${testError ? `${name} failed: ${redact(testError)}. ` : ""}` +
                    `Could not confirm audio restoration: ${redact(restoreError)}. ` +
                    `Check service ${JSON.stringify(selection.key)} and restore its original audio manually.`
                );
            }
            if (testError) throw new Error(`${name} failed; original audio verified: ${redact(testError)}`);
        }, 120000, !reason);
    }
};
