module.exports = (seconds) => {
    const time = [
        Math.floor(seconds / 3600),
        Math.floor((seconds % 3600) / 60),
        Math.floor(seconds % 60),
    ]
        .map((value) => String(value).padStart(2, "0"))
        .join(":");

    return time;
};
