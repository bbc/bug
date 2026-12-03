const configGet = require("@core/config-get");
const mongoCollection = require("@core/mongo-collection");
const aristaApi = require("@utils/arista-api");
const deviceSetPending = require("@services/device-setpending");
const logger = require("@core/logger")(module);

module.exports = async (interfaceId, untaggedVlan = 1, taggedVlans = []) => {

    try {
        if (!interfaceId) {
            throw new Error("interfaceId is required");
        }

        const config = await configGet();
        if (!config) {
            throw new Error("failed to load config");
        }

        const interfaceCollection = await mongoCollection("interfaces");
        const iface = await interfaceCollection.findOne({ interfaceId: interfaceId });
        if (!iface) {
            throw new Error(`interface ${interfaceId} not found`);
        }
        logger.info(`interface ${interfaceId} found in db`);

        // so ... arista uses the word 'ALL' whereas the bug UI controls deliver '1-4094'
        // we need to convert
        if (taggedVlans.length === 1 && taggedVlans[0] === "1-4094") {
            taggedVlans = "ALL";
        }

        const commands = [
            "enable",
            "configure",
            `interface ${interfaceId}`,
            "no switchport access vlan",
            "switchport mode trunk",
            `switchport trunk native vlan ${untaggedVlan}`,
        ];

        logger.info(`setting vlan ${untaggedVlan} on interface ${interfaceId}`);

        if (taggedVlans !== "ALL") {
            // make sure taggedVlans contains the untagged vlan
            if (!taggedVlans.includes(untaggedVlan)) {
                taggedVlans.push(untaggedVlan);
            }
            commands.push(`switchport trunk allowed vlan ${taggedVlans.join(",")}`);
        }

        // do the stuff
        await aristaApi({
            host: config.address,
            protocol: "https",
            port: 443,
            username: config.username,
            password: config.password,
            commands: commands,
        });

        logger.info(`success - updating DB`);

        // we're going to break out any ranges or 'ALL's into an array of desired vlans
        const dataToSet = {
            mode: "trunk",
            trunkAllowedVlans: taggedVlans === "ALL" ? "ALL" : taggedVlans.join(","),
            trunkingNativeVlanId: untaggedVlan,
        };
        logger.info("dataToSet", dataToSet);
        // update db
        const dbResult = await interfaceCollection.updateOne({ interfaceId: interfaceId }, { $set: dataToSet });
        logger.info(`${JSON.stringify(dbResult.result)}`);
        await deviceSetPending(false);
        return true;
    } catch (error) {
        error.message = `interface-setvlantrunk(${interfaceId}): ${error.stack || error.message}`;
        logger.error(error.message);
        throw error;
    }
};
