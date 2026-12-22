const { isIPv4 } = require("node:net");
const createError = require("http-errors");
const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");

module.exports = async (streamType) => {
    if (streamType !== "udp" && streamType !== "rtp") {
        throw createError(400, "Unsupported codec transport");
    }

    const config = await configGet();
    if (!config) {
        throw createError(503, "Panel configuration is unavailable");
    }
    if (!config.codecSource) {
        return [];
    }

    const cached = await mongoSingle.get("codecdb");
    if (cached?.source !== config.codecSource) {
        return [];
    }

    return cached.codecs
        .filter(
            (codec) =>
                typeof codec?.id === "string" &&
                codec.id &&
                typeof codec.name === "string" &&
                Array.isArray(codec.capabilities) &&
                codec.capabilities.includes(streamType) &&
                typeof codec.address === "string" &&
                isIPv4(codec.address) &&
                Number.isInteger(codec.port) &&
                codec.port >= 1024 &&
                codec.port <= 65531
        )
        .map(({ id, name, address, port, device }) => ({
            id,
            name,
            address,
            port,
            device: [device?.manufacturer, device?.model].filter(Boolean).join(" "),
        }));
};
