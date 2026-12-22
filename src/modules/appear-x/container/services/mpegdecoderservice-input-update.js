"use strict";

const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const AppearXApi = require("@utils/appearx-api");
const inputGet = require("@services/mpegdecoderservice-input-get");
const { validateNewInput, updateDeviceInput } = require("@utils/mpegdecoder-new-input");
const writeUniqueInput = require("@utils/mpegdecoder-input-write");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, draft) => {
    let writeAttempted = false;
    try {
        const [config, current, inputs] = await Promise.all([
            configGet(),
            inputGet(serviceId),
            mongoSingle.get("mpegIpInputs"),
        ]);
        if (!config) throw new Error("Device configuration is unavailable");
        if (current.state !== "external" || current.inputId !== draft.expectedInputId ||
            current.sourceId !== draft.expectedSourceId) {
            throw new Error("Decoder input changed; refresh and try again");
        }
        const input = Array.isArray(inputs) && inputs.find((item) => item.key === current.inputId);
        if (!input || !Number.isInteger(input.slot)) throw new Error("IP input data is unavailable");
        const settings = validateNewInput(
            draft.updateInput,
            current.interfaces.filter((item) => item.slot === input.slot)
        );
        const value = updateDeviceInput(input.value, settings);
        const api = new AppearXApi({ host: config.address, username: config.username, password: config.password });
        if (!(await api.connect())) throw new Error("Device connection failed");

        const slot = input.slot.toString(16);
        await writeUniqueInput(api, settings.paths, { id: input.key, slot: input.slot }, async () => {
            if (!(await mongoSingle.set("mpegDecoderInputDataLastUpdated", new Date(), 60))) {
                throw new Error("Failed to protect the input cache");
            }
            writeAttempted = true;
            const result = await api.post({
                path: `board/${slot}/ui/firewall-gui/board/${slot}/api/jsonrpc`,
                method: "ipGateway:1.56/input/SetInputs",
                params: { data: [{ key: input.key, value }] },
            });
            if (!result) throw new Error("The device did not confirm the IP input update");
        });
        if (!(await mongoSingle.set("mpegDecoderInputDataLastUpdated", new Date(), 60))) {
            throw new Error("Failed to protect the input cache");
        }
        const cached = await mongoSingle.get("mpegIpInputs");
        if (!Array.isArray(cached) || !cached.some((item) => item.key === input.key)) {
            throw new Error("IP input cache is unavailable");
        }
        if (!(await mongoSingle.set("mpegIpInputs", cached.map((item) =>
            item.key === input.key ? { ...item, value } : item
        ), 60))) {
            throw new Error("Failed to update the IP input cache");
        }
        logger.info(`Updated IP input ${input.key}`);
    } catch (error) {
        logger.error(`Failed to update decoder IP input for ${serviceId}: ${error?.stack || error?.message || error}`);
        if (writeAttempted) {
            throw new Error(`The IP input may have been updated; check the device before retrying: ${error.message}`);
        }
        throw error;
    }
};
