"use strict";

const mongoSingle = require("@core/mongo-single");
const configGet = require("@core/config-get");
const AppearXApi = require("@utils/appearx-api");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, enabled) => {
    try {
        const config = await configGet();
        if (!config) throw new Error("Device configuration is unavailable");

        const api = new AppearXApi({
            host: config.address,
            username: config.username,
            password: config.password,
        });
        if (!(await api.connect())) throw new Error("Device connection failed");

        const path = "mmi/service_decoderpool/api/jsonrpc";
        const result = await api.post({ path, method: "Xger:2.65/coderService/GetCoderServices" });
        if (!Array.isArray(result?.data)) throw new Error("Decoder service data is unavailable");
        const service = result.data.find((entry) => entry.key === serviceId);
        if (service?.value?.coderType !== "DECODER" || typeof service.value.enabled !== "boolean") {
            throw new Error(`Decoder service ${serviceId} is unavailable or has an invalid enabled state`);
        }
        const updatedService = { ...service, value: { ...service.value, enabled } };
        const update = await api.post({
            path,
            method: "Xger:2.65/coderService/SetCoderServices",
            params: { data: [updatedService] },
        });
        if (!update) throw new Error("Device did not confirm the decoder service update");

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
        logger.info(`${enabled ? "Enabled" : "Disabled"} decoder service ${serviceId}`);
        return true;
    } catch (error) {
        logger.error(`Failed to ${enabled ? "enable" : "disable"} decoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
