"use strict";

const mongoSingle = require("@core/mongo-single");
const configGet = require("@core/config-get");
const AppearXApi = require("@utils/appearx-api");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, updateValue, { prepare, requireUnprotected = false, verify } = {}) => {
    const config = await configGet();
    if (!config) throw new Error("Device configuration is unavailable");

    const api = new AppearXApi({
        host: config.address,
        username: config.username,
        password: config.password,
    });
    if (!(await api.connect())) throw new Error("Device connection failed");

    const prepared = prepare ? await prepare(api) : undefined;
    const path = "mmi/service_decoderpool/api/jsonrpc";
    const result = await api.post({ path, method: "Xger:2.65/coderService/GetCoderServices" });
    if (!Array.isArray(result?.data)) throw new Error("Decoder service data is unavailable");
    const service = result.data.find((entry) => entry.key === serviceId);
    if (service?.value?.coderType !== "DECODER") {
        throw new Error(`Decoder service ${serviceId} is unavailable`);
    }
    let updatedService = { ...service, value: updateValue(service.value, prepared) };
    if (requireUnprotected) {
        const latestConfig = await configGet();
        if (!latestConfig) throw new Error("Device configuration is unavailable");
        if (latestConfig.protectedServices != null && !Array.isArray(latestConfig.protectedServices)) {
            throw new Error("Service protection data is invalid");
        }
        if (latestConfig.protectedServices?.includes(serviceId)) throw new Error("Decoder service is protected");
    }
    logger.info(`Updating decoder service ${serviceId}`);
    const update = await api.post({
        path,
        method: "Xger:2.65/coderService/SetCoderServices",
        params: { data: [updatedService] },
    });
    if (!update) throw new Error("Device did not confirm the decoder service update");

    await mongoSingle.set("mpegDecoderServicesLastUpdated", new Date(), 60);
    if (verify) {
        const readback = await api.post({ path, method: "Xger:2.65/coderService/GetCoderServices" });
        if (!Array.isArray(readback?.data)) throw new Error("Decoder update could not be verified");
        const confirmed = readback.data.find((entry) => entry.key === serviceId);
        if (!confirmed || !verify(confirmed.value)) throw new Error("Decoder update could not be verified");
        updatedService = confirmed;
    }
    const currentServices = await mongoSingle.get("mpegDecoderServices");
    if (!Array.isArray(currentServices)) throw new Error("Decoder service cache is unavailable after updating the device");
    const updatedServices = currentServices.map((entry) =>
        entry.key === serviceId ? updatedService : entry
    );
    if (!updatedServices.some((entry) => entry.key === serviceId)) {
        throw new Error(`Decoder service ${serviceId} is missing from the cache after updating the device`);
    }
    if (!(await mongoSingle.set("mpegDecoderServices", updatedServices, 60))) {
        throw new Error("Failed to update decoder service cache after updating the device");
    }
    return true;
};
