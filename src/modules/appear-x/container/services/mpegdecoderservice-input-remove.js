"use strict";

const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const AppearXApi = require("@utils/appearx-api");
const { getSourceDetails } = require("@utils/mpegdecoder-inputs");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, inputId) => {
    try {
        const config = await configGet();
        if (!config) throw new Error("Device configuration is unavailable");
        const api = new AppearXApi({ host: config.address, username: config.username, password: config.password });
        if (!(await api.connect())) throw new Error("Device connection failed");

        const chassis = await api.post({ path: "mmi/api/jsonrpc", method: "mmi:5.1/cards/GetChassisInfo" });
        if (!Array.isArray(chassis?.data?.cards)) throw new Error("Chassis data is unavailable");
        if (chassis.data.cards.some((card) => !Array.isArray(card?.value?.features))) {
            throw new Error("Chassis feature data is incomplete");
        }
        const cards = chassis.data.cards.filter((card) =>
            Array.isArray(card?.value?.features) &&
            (card.value.features.includes("ipinput") || card.value.features.includes("ipoutput"))
        );
        if (!cards.length || cards.some((card) => !Number.isInteger(card.value.slot))) {
            throw new Error("Input service boards are unavailable");
        }

        const inputServices = [];
        const inputLocations = [];
        for (const card of cards) {
            const slot = card.value.slot;
            const services = await api.post({
                path: `board/${slot}/api/jsonrpc`,
                method: "board:4.0/services/GetInputServices",
                params: { query: { value: { servicePresence: "ALL" } } },
            });
            if (!Array.isArray(services?.data)) throw new Error("Input service data is unavailable");
            inputServices.push(...services.data);
            if (card.value.features.includes("ipinput")) {
                const hexSlot = slot.toString(16);
                const path = `board/${hexSlot}/ui/firewall-gui/board/${hexSlot}/api/jsonrpc`;
                const inputs = await api.post({ path, method: "ipGateway:1.56/input/GetInputs" });
                if (!Array.isArray(inputs?.data)) throw new Error("IP input data is unavailable");
                if (inputs.data.some((input) => input?.key === inputId)) inputLocations.push(path);
            }
        }
        if (inputLocations.length !== 1) throw new Error("The old IP input is missing or ambiguous");
        const ids = new Set();
        for (const service of inputServices) {
            if (typeof service?.key !== "string" || !service.key ||
                !service.value || typeof service.value !== "object" || Array.isArray(service.value) ||
                (service.value.sources != null && !Array.isArray(service.value.sources))) {
                throw new Error("Input service data is incomplete");
            }
            for (const id of [service.key, ...(service.value.sources || []).map((source) => source?.key)]) {
                if (typeof id !== "string" || !id || ids.has(id)) throw new Error("Input sources are ambiguous");
                ids.add(id);
            }
        }
        const sourceDetails = getSourceDetails(inputServices);
        const owners = inputServices.filter((service) =>
            service.key === inputId && typeof service.value.nodeType === "string" &&
            service.value.nodeType.startsWith("Flow::FlowSource::IpInputProxy::")
        );
        if (owners.length !== 1 || !Array.isArray(owners[0].value.sources)) {
            throw new Error("The old IP input's sources are unavailable");
        }
        const decoders = await api.post({
            path: "mmi/service_decoderpool/api/jsonrpc",
            method: "Xger:2.65/coderService/GetCoderServices",
        });
        if (!Array.isArray(decoders?.data)) throw new Error("Decoder service data is unavailable");
        let decoderUsesInput = false;
        if (!decoders.data.some((decoder) => decoder?.key === serviceId && decoder.value?.coderType === "DECODER")) {
            throw new Error("The decoder is unavailable");
        }
        for (const decoder of decoders.data) {
            if (!decoder?.value || typeof decoder.key !== "string" ||
                typeof decoder.value.coderType !== "string") throw new Error("Decoder data is incomplete");
            if (decoder.value.coderType !== "DECODER") continue;
            const source = decoder.value.video?.source;
            const sources = source?.ts?.sources;
            if (!source || Object.keys(source).length !== 1 || !Array.isArray(sources) || sources.length === 0) {
                throw new Error("Decoder usage is unknown");
            }
            for (const entry of sources) {
                const detail = sourceDetails.get(entry?.value);
                if (!detail) throw new Error("Decoder usage is unknown");
                if (detail.inputId === inputId) decoderUsesInput = true;
            }
        }
        const usage = await api.post({
            path: inputLocations[0],
            method: "ipGateway:1.56/input/CheckUsageInputs",
            params: { ids: [inputId] },
        });
        if (!Array.isArray(usage?.data) || usage.data.length !== 1 ||
            usage.data[0]?.key !== inputId || typeof usage.data[0]?.value !== "boolean") {
            throw new Error("IP input usage is unknown");
        }
        if (decoderUsesInput || usage.data[0].value) return "retained";

        const latestConfig = await configGet();
        if (!latestConfig || (latestConfig.protectedServices != null && !Array.isArray(latestConfig.protectedServices))) {
            throw new Error("Service protection data is unavailable");
        }
        if (latestConfig.protectedServices?.includes(serviceId)) throw new Error("Decoder service is protected");
        if (!(await mongoSingle.set("mpegDecoderInputDataLastUpdated", new Date(), 60))) {
            throw new Error("Failed to protect the input cache before deletion");
        }
        const result = await api.post({
            path: inputLocations[0],
            method: "ipGateway:1.56/input/DeleteInputs",
            params: { ids: [inputId] },
        });
        if (!result) throw new Error("The device did not confirm IP input deletion");
        if (!(await mongoSingle.set("mpegDecoderInputDataLastUpdated", new Date(), 60))) {
            throw new Error("Failed to protect the input cache after deletion");
        }
        const readback = await api.post({ path: inputLocations[0], method: "ipGateway:1.56/input/GetInputs" });
        if (!Array.isArray(readback?.data) || readback.data.some((input) => input?.key === inputId)) {
            throw new Error("IP input deletion could not be verified");
        }
        for (const key of ["mpegIpInputs", "mpegDecoderInputServices", "mpegIpInputUsage"]) {
            const cached = await mongoSingle.get(key);
            if (Array.isArray(cached) && !(await mongoSingle.set(key, cached.filter((entry) => entry.key !== inputId), 60))) {
                throw new Error(`Failed to update ${key} after deleting the IP input`);
            }
        }
        logger.info(`Removed unused IP input ${inputId}`);
        return "deleted";
    } catch (error) {
        logger.error(`Failed to remove IP input ${inputId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
