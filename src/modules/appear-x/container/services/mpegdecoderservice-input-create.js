"use strict";

const { isDeepStrictEqual } = require("node:util");
const { isIPv4 } = require("node:net");
const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const AppearXApi = require("@utils/appearx-api");
const { getIpAutoFirstSource } = require("@utils/mpegdecoder-inputs");
const { validateNewInput, toDeviceInput } = require("@utils/mpegdecoder-new-input");
const writeUniqueInput = require("@utils/mpegdecoder-input-write");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, draft) => {
    try {
        const config = await configGet();
        if (!config) throw new Error("Device configuration is unavailable");
        const api = new AppearXApi({ host: config.address, username: config.username, password: config.password });
        if (!(await api.connect())) throw new Error("Device connection failed");
        const chassis = await api.post({ path: "mmi/api/jsonrpc", method: "mmi:5.1/cards/GetChassisInfo" });
        if (!Array.isArray(chassis?.data?.cards) ||
            chassis.data.cards.some((card) => !Array.isArray(card?.value?.features))) {
            throw new Error("Chassis data is unavailable or incomplete");
        }
        const cards = chassis.data.cards.filter((card) =>
            card.value.features.includes("ipinput") || card.value.features.includes("ipoutput")
        );
        if (!cards.length || cards.some((card) => !Number.isInteger(card.value.slot))) {
            throw new Error("Input service boards are unavailable");
        }
        const card = cards.find((item) =>
            item.value.slot === draft.newInput.slot && item.value.features.includes("ipinput")
        );
        if (!card || cards.filter((item) => item.value.slot === card.value.slot).length !== 1) {
            throw new Error("The selected IP input card is unavailable or ambiguous");
        }
        const slot = card.value.slot;
        const hex = slot.toString(16);
        const path = `board/${hex}/ui/firewall-gui/board/${hex}/api/jsonrpc`;
        const interfaceResult = await api.post({ path, method: "ipGateway:1.56/ipinterface/GetIpInterfaces" });
        if (!Array.isArray(interfaceResult?.data)) throw new Error("IP interface data is unavailable");
        const interfaces = interfaceResult.data
            .filter((item) =>
                (item?.value?.ipv4?.enabled === true || item?.value?.ipv6?.enabled === true) &&
                isIPv4(item?.value?.ipv4?.ipAddress || "") &&
                item.value.ipv4.ipAddress !== "0.0.0.0"
            )
            .map((item) => ({ id: item.key, name: item.value.name, slot, enabled: true }));
        const input = validateNewInput(draft.newInput, interfaces);
        const value = toDeviceInput(input);
        const getInputs = async () => {
            const result = await api.post({ path, method: "ipGateway:1.56/input/GetInputs" });
            if (!Array.isArray(result?.data)) throw new Error("IP input data is unavailable");
            return result.data;
        };
        const getServices = async () => {
            const results = await Promise.all(cards.map((item) => api.post({
                path: `board/${item.value.slot}/api/jsonrpc`,
                method: "board:4.0/services/GetInputServices",
                params: { query: { value: { servicePresence: "ALL" } } },
            })));
            if (results.some((result) => !Array.isArray(result?.data))) throw new Error("Input source data is unavailable");
            return results.flatMap((result) => result.data);
        };
        const decoderResult = await api.post({
            path: "mmi/service_decoderpool/api/jsonrpc",
            method: "Xger:2.65/coderService/GetCoderServices",
        });
        if (!Array.isArray(decoderResult?.data)) throw new Error("Decoder service data is unavailable");
        const decoder = decoderResult.data.find((item) => item.key === serviceId && item.value?.coderType === "DECODER");
        const source = decoder?.value?.video?.source;
        const refs = source?.ts?.sources;
        if (!source || Object.keys(source).length !== 1 || !Array.isArray(refs) || refs.length > 1 ||
            (refs.length === 1 && (refs[0]?.key !== "MAIN" || typeof refs[0]?.value !== "string"))) {
            throw new Error("Decoder source configuration cannot be changed here");
        }
        if ((refs[0]?.value ?? null) !== draft.expectedSourceId) {
            throw new Error("Decoder source changed; refresh and try again");
        }
        await writeUniqueInput(api, input.paths, null, async () => {
            if ((await getInputs()).some((item) => item.key === draft.newInputId)) {
                throw new Error("The new IP input ID is already in use");
            }
            const latestConfig = await configGet();
            if (!latestConfig || latestConfig.address !== config.address ||
                (latestConfig.protectedServices != null && !Array.isArray(latestConfig.protectedServices))) {
                throw new Error("Device configuration or protection data changed");
            }
            if (latestConfig.protectedServices?.includes(serviceId)) throw new Error("Decoder service is protected");
            if (!(await mongoSingle.set("mpegDecoderInputDataLastUpdated", new Date(), 60))) {
                throw new Error("Failed to protect the input cache before creation");
            }
            const result = await api.post({
                path,
                method: "ipGateway:1.56/input/SetInputs",
                params: { data: [{ key: draft.newInputId, value }] },
            });
            if (!result) throw new Error("The device did not confirm IP input creation");
        });
        if (!(await mongoSingle.set("mpegDecoderInputDataLastUpdated", new Date(), 60))) {
            throw new Error("Failed to protect the input cache after creation");
        }
        const matches = (await getInputs()).filter((item) => item.key === draft.newInputId);
        if (matches.length !== 1 || !isDeepStrictEqual(matches[0].value, value)) {
            throw new Error("IP input creation could not be verified");
        }
        let services;
        let sourceId;
        const deadline = Date.now() + 60000;
        while (!sourceId) {
            services = await getServices();
            sourceId = getIpAutoFirstSource(draft.newInputId, services);
            const remaining = deadline - Date.now();
            if (sourceId || remaining <= 0) break;
            await new Promise((resolve) => setTimeout(resolve, Math.min(2000, remaining)));
        }
        if (!sourceId) throw new Error("Timed out waiting 60 seconds for the new input's Auto First source");

        const cachedInputs = await mongoSingle.get("mpegIpInputs");
        const cachedServices = await mongoSingle.get("mpegDecoderInputServices");
        if (!Array.isArray(cachedInputs) || !Array.isArray(cachedServices)) throw new Error("Input cache is unavailable");
        if (!(await mongoSingle.set("mpegDecoderInputDataLastUpdated", new Date(), 60)) ||
            !(await mongoSingle.set("mpegIpInputs", [
                ...cachedInputs.filter((item) => item.key !== draft.newInputId),
                { ...matches[0], slot, status: null },
            ], 60)) ||
            !(await mongoSingle.set("mpegDecoderInputServices", services, 60))) {
            throw new Error("Failed to update the input cache after creation");
        }
        logger.info(`Created IP input ${draft.newInputId}`);
        return { inputId: draft.newInputId, sourceId };
    } catch (error) {
        logger.error(`Failed to create IP input ${draft.newInputId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
