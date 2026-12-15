module.exports = (audios, serviceStatus) => {
    if (!Array.isArray(audios)) return null;

    return {
        configured: audios.reduce((count, audio) => count + (audio.backup?.value ? 2 : 1), 0),
        running: serviceStatus
            ? (serviceStatus.audio?.value?.audios ?? [])
                .flatMap((audio) => [audio.main, audio.backup?.value])
                .filter((audio) => audio?.output?.cannotEncode === false &&
                    audio.source?.cannotDecode?.value !== true).length
            : null,
    };
};
