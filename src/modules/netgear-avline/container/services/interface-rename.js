const configGet = require("@core/config-get");
const mongoCollection = require("@core/mongo-collection");
const netgearApi = require("@utils/netgear-api");

module.exports = async (port, newName) => {
    if (port === undefined || port === null || port === "") {
        throw new Error("port is required");
    }
    if (typeof newName !== "string") {
        throw new Error("interfaceName is required");
    }

    const config = await configGet();
    if (!config) {
        return false;
    }

    const NetgearApi = new netgearApi({
        host: config.address,
        username: config.username,
        password: config.password,
    });

    console.log(`interface-rename: renaming interface ${port} to '${newName}' ...`);

    // fetch existing config
    const portConfig = await NetgearApi.get({ path: `swcfg_port?portid=${port}` });

    // replace value
    portConfig.switchPortConfig.description = newName;
    delete portConfig.resp;

    // save it back
    const result = await NetgearApi.post({ path: `swcfg_port?portid=${port}`, params: portConfig });

    if (result?.resp?.status === "success") {
        console.log(`interface-rename: success - updating DB`);
        // update db
        try {
            const interfacesCollection = await mongoCollection("interfaces");
            const dbResult = await interfacesCollection.updateOne(
                { port: parseInt(port, 10) },
                { $set: { description: newName } }
            );
            console.log(`interface-rename: ${JSON.stringify(dbResult.result)}`);
            return true;
        } catch (error) {
            console.log(`interface-rename: failed to update db`);
            console.log(error);
            return false;
        }
    }
    return false;
};
