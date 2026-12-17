function buildAudioCases(service, videoProfile, profiles) {
    const audios = service?.value?.audios;
    const components = Array.isArray(audios)
        ? audios.flatMap((audio) => [audio?.main, audio?.backup?.value].filter(Boolean))
        : [];
    const reservedPids = [
        service?.value?.video?.destination?.ts?.pid,
        service?.value?.output?.ts?.pcrPid,
        service?.value?.output?.ts?.pmtPid,
    ];
    let reason;
    if (!service) reason = "write tests not enabled";
    else if (!Array.isArray(audios)) reason = "audio configuration unavailable";
    else if (!service.value.video?.source?.sdi || !["NORMAL", "LOW"].includes(videoProfile?.value?.latency)) {
        reason = "audio editing unavailable for this configuration";
    } else if (audios.some((audio) => !audio?.main) ||
        reservedPids.some((pid) => !Number.isInteger(pid)) || components.some((component) =>
        !Number.isInteger(component.uid) ||
        !Number.isInteger(component.destination?.ts?.pid) ||
        !Array.isArray(component.source?.embedded?.channels?.channels) ||
        component.source.embedded.channels.channels.some((channel) =>
            !Number.isInteger(channel.channel) || channel.audioEssenceId?.value
        )
    )) {
        reason = "available audio channels or PIDs cannot be determined";
    }

    let base;
    if (!reason) {
        const usedChannels = new Set(components.flatMap((component) =>
            component.source.embedded.channels.channels.map((channel) => channel.channel)
        ));
        const channel = Array.from({ length: 8 }, (_, index) => index * 2 + 1)
            .find((first) => !usedChannels.has(first) && !usedChannels.has(first + 1));
        const audioPids = components.map((component) => component.destination.ts.pid);
        const usedPids = new Set([...reservedPids, ...audioPids]);
        let pid = Math.max(200, ...audioPids) + 1;
        while (pid <= 8190 && usedPids.has(pid)) pid++;
        if (pid > 8190) {
            pid = 32;
            while (pid <= 8190 && usedPids.has(pid)) pid++;
        }
        const uid = Math.max(-1, ...components.map((component) => component.uid)) + 1;
        if (!channel || pid > 8190 || !Number.isSafeInteger(uid)) {
            reason = "no audio channel pair, PID or UID available";
        } else {
            base = {
                main: {
                    uid,
                    source: {
                        embedded: {
                            codec: { value: "PCM" },
                            channels: {
                                channels: [{ channel, audioEssenceId: {} }, { channel: channel + 1, audioEssenceId: {} }],
                                isCustom: false,
                            },
                            depdec: {},
                            channelMode: { value: "STEREO" },
                            channelMapping: {},
                            componentPriorityList: {},
                        },
                    },
                    numAuPerPes: {},
                    lipSyncAdjustment: {},
                    latencyAdjustment: {},
                    levelAdjustment: {},
                    loudness: {},
                    passthrough: true,
                    profile: { id: {}, cpy: {} },
                    destination: { ts: { language: "eng", pid, audioType: "UNDEFINED" } },
                },
                backup: {},
            };
        }
    }

    const profileIds = [...new Set(profiles.map((profile) => profile.key).filter((key) => typeof key === "string" && key))];
    const cases = [];
    function add(name, change, requiresProfile = false) {
        const unavailable = reason || (requiresProfile && !profileIds.length ? "no audio profiles available" : undefined);
        const candidate = base && structuredClone(base);
        if (!unavailable) change(candidate, profileIds[0]);
        cases.push({ name, reason: unavailable, candidate });
    }
    function setCodec(audio, codec, passthrough, profileId) {
        const { main } = audio;
        const source = main.source.embedded;
        main.passthrough = passthrough;
        main.profile.id = passthrough ? {} : { value: profileId };
        source.codec = { value: codec };
        source.channelMode = codec === "PCM" ? { value: "STEREO" } : {};
        source.channelMapping = codec === "PCM" && !passthrough ? { value: "LR" } : {};
        source.depdec = codec === "DOLBY_E" && !passthrough
            ? { value: { dolbyEProgNum: 1, stereoDownmixMode: "AUTO" } }
            : {};
    }

    add("add and remove audio", () => {});
    for (const [codec, passthrough] of [
        ["PCM", false], ["PCM", true], ["DOLBY_E", true], ["DOLBY_E", false], ["AC3", true], ["EAC3", true],
    ]) {
        add(`audio source ${codec}${passthrough ? " passthrough" : " encode"}`,
            (audio, profileId) => setCodec(audio, codec, passthrough, profileId), !passthrough);
    }
    for (let channel = 1; channel <= 15; channel += 2) {
        add(`audio source channels ${channel}-${channel + 1}`, (audio) => {
            const channels = audio.main.source.embedded.channels.channels;
            channels[0].channel = channel;
            channels[1].channel = channel + 1;
        });
    }
    for (let program = 1; program <= 8; program++) {
        add(`audio Dolby E program ${program}`, (audio, profileId) => {
            setCodec(audio, "DOLBY_E", false, profileId);
            audio.main.source.embedded.depdec.value.dolbyEProgNum = program;
        }, true);
    }
    if (!profileIds.length) add("audio profile", () => {}, true);
    for (const profileId of profileIds) {
        add(`audio profile ${JSON.stringify(profileId)}`, (audio) => setCodec(audio, "PCM", false, profileId));
    }
    return { original: audios, base, cases };
}

module.exports = { buildAudioCases };
