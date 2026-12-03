const comrexSocket = require("@utils/comrex-socket");
const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (profileId, profileName) => {
    if (typeof profileName !== "string" || profileName.length === 0) {
        throw new Error("profileName is required");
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
        let cmd = `<setProfile id="${profileId}">`;
        cmd += `<settings name="${profileName}"/>`;
        cmd += `</setProfile>`;
        logger.info(`sending '${cmd}'`);
        device.send(cmd);
        setTimeout(() => {
            device.disconnect();
        }, 1000);

        // now we can assume it's worked, we should update the db
        const profileList = await mongoSingle.get("profileList");
        const foundProfile = profileList.find((profile) => profile.id === parseInt(profileId, 10));
        foundProfile.settings.name = profileName;
        await mongoSingle.set("profileList", profileList, 60);
        return true;
    } catch (error) {
        logger.error(error?.message || error);
        throw error;
    }
};
