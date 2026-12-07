const configGet = require("@core/config-get");
const configPutViaCore = require("@core/config-putviacore");

module.exports = async (serviceId) => {
    const config = await configGet();
    if (!config) {
        return false;
    }

    if (!config.protectedServices.includes(serviceId)) {
        console.log(`cannot find service ${serviceId}`);
        return false;
    }

    console.log(`unprotecting service ${serviceId}`);

    config.protectedServices = config.protectedServices.filter((item) => item !== serviceId);

    return await configPutViaCore(config);
};
