const configGet = require("@core/config-get");
const mongoCollection = require("@core/mongo-collection");
const aristaApi = require("@utils/arista-api");
const deviceSetPending = require("@services/device-setpending");
const logger = require("@core/logger")(module);

module.exports = async (interfaceId, untaggedVlan = "1") => {
    try {
        if (!interfaceId) {
            throw new Error("interfaceId is required");
        }

        const config = await configGet();
        if (!config) {
            throw new Error("failed to load config");
        }

        logger.info(`setting vlan ${untaggedVlan} on interface ${interfaceId}`);

        const interfaceCollection = await mongoCollection("interfaces");
        const iface = await interfaceCollection.findOne({ interfaceId: interfaceId });
        if (!iface) {
            throw new Error(`interface ${interfaceId} not found`);
        }

        const commands = ["enable", "configure", `interface ${interfaceId}`];

        // if the interface is currently in trunk mode, change it
        if (iface.mode === "trunk") {
            logger.info(`interface ${interfaceId} is in trunk mode, changing to access`);
            commands.push("no switchport trunk native vlan");
            commands.push("no switchport trunk allowed vlan");
            commands.push("switchport mode access");
        }

        // now change the access vlan
        commands.push(`switchport access vlan ${untaggedVlan}`);

        await aristaApi({
            host: config.address,
            protocol: "https",
            port: 443,
            username: config.username,
            password: config.password,
            commands: commands,
        });

        logger.info(`success - updating DB`);

        // update db
        const dbResult = await interfaceCollection.updateOne(
            { interfaceId: interfaceId },
            { $set: { mode: "access", accessVlanId: parseInt(untaggedVlan, 10) } }
        );
        logger.info(`${JSON.stringify(dbResult.result)}`);
        await deviceSetPending(false);
        return true;
    } catch (error) {
        error.message = `interface-setvlanaccess(${interfaceId}): ${error.stack || error.message}`;
        logger.error(error.message);
        throw error;
    }
};
