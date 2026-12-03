const comrexSocket = require("@utils/comrex-socket");
const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (peerId, peerName) => {
    if (typeof peerName !== "string" || peerName.length === 0) {
        throw new Error("peerName is required");
    }

    const config = await configGet();
    if (!config) {
        throw new Error("failed to load config");
    }

    try {
        const device = new comrexSocket({
            host: config.address,
            port: config.port,
            username: config.username,
            password: config.password,
        });
        await device.connect();
        const cmd = `<setPeerSettings id="${peerId}" name="${peerName}"/>`;
        logger.info(`sending '${cmd}'`);
        device.send(cmd);
        setTimeout(() => {
            device.disconnect();
        }, 1000);

        // now we can assume it's worked, we should update the db
        const peerList = await mongoSingle.get("peerList");
        const foundPeer = peerList.find((peer) => peer.id === parseInt(peerId, 10));
        foundPeer.name = peerName;
        await mongoSingle.set("peerList", peerList, 60);
        return true;
    } catch (error) {
        logger.error(error?.message || error);
        throw error;
    }
};
