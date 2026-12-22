"use strict";

const updateDecoderService = require("@utils/mpegdecoderservice-update");
const { getInternalSources, getIpAutoFirstSource, getSourceDetails, isSupportedIpInput } = require("@utils/mpegdecoder-inputs");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, sourceId, expectedSourceId, inputId = null, expectedInputId = null) => {
    try {
        if (typeof sourceId !== "string" || !sourceId.trim()) {
            throw new Error("A valid source is required; unlinking without a replacement is not supported");
        }
        if (inputId !== null && (typeof inputId !== "string" || !inputId.trim())) throw new Error("Invalid IP input");
        if (expectedInputId !== null && (typeof expectedInputId !== "string" || !expectedInputId.trim())) {
            throw new Error("Invalid current IP input");
        }
        if (expectedSourceId !== null && (typeof expectedSourceId !== "string" || !expectedSourceId.trim())) {
            throw new Error("Invalid expected decoder source");
        }

        return await updateDecoderService(serviceId, (value, prepared) => {
            const source = value.video?.source;
            const sources = source?.ts?.sources;
            if (!source || Object.keys(source).length !== 1 || !Array.isArray(sources) || sources.length > 1 ||
                (sources.length === 1 && (sources[0]?.key !== "MAIN" || typeof sources[0]?.value !== "string"))) {
                throw new Error("Decoder source configuration cannot be changed here");
            }
            if ((sources[0]?.value ?? null) !== expectedSourceId) {
                throw new Error("Decoder source changed; refresh and try again");
            }
            const countSource = (id) => prepared.inputServices.reduce((count, item) =>
                count + (item?.key === id ? 1 : 0) +
                (Array.isArray(item?.value?.sources) ? item.value.sources.filter((child) => child?.key === id).length : 0),
            0);
            if ((expectedSourceId !== null && countSource(expectedSourceId) !== 1) || countSource(sourceId) !== 1) {
                throw new Error("Decoder source is unavailable or ambiguous");
            }
            if (expectedInputId !== null) {
                const matchingOwners = prepared.inputServices.filter((service) =>
                    service.key === expectedInputId &&
                    service.value?.nodeType?.startsWith("Flow::FlowSource::IpInputProxy::") &&
                    (service.value.sources?.some((item) => item.key === expectedSourceId) || service.key === expectedSourceId)
                );
                if (matchingOwners.length !== 1 ||
                    getSourceDetails(prepared.inputServices).get(expectedSourceId)?.inputId !== expectedInputId) {
                    throw new Error("Current IP input source is unavailable or ambiguous");
                }
            } else if (expectedSourceId !== null &&
                prepared.internalSources.filter((item) => item.id === expectedSourceId).length !== 1) {
                throw new Error("Current internal source is unavailable or ambiguous");
            }
            if (inputId === null) {
                if (prepared.internalSources.filter((item) => item.id === sourceId).length !== 1) {
                    throw new Error("Selected internal source is unavailable or ambiguous");
                }
            } else {
                const inputs = prepared.ipInputs.filter((input) => input.key === inputId);
                if (inputs.length !== 1 || inputs[0].value?.enabled !== true ||
                    !isSupportedIpInput(inputs[0]) ||
                    getIpAutoFirstSource(inputId, prepared.inputServices) !== sourceId) {
                    throw new Error("Selected IP input or Auto First source is unavailable or changed");
                }
            }
            return {
                ...value,
                video: {
                    ...value.video,
                    source: {
                        ...source,
                        ts: {
                            ...source.ts,
                            sources: [{ ...sources[0], key: "MAIN", value: sourceId }],
                        },
                    },
                },
            };
        }, {
            requireUnprotected: true,
            verify: (value) => {
                const sources = value?.video?.source?.ts?.sources;
                return Array.isArray(sources) &&
                    sources.length === 1 && sources[0]?.key === "MAIN" && sources[0]?.value === sourceId;
            },
            prepare: async (api) => {
                const chassis = await api.post({ path: "mmi/api/jsonrpc", method: "mmi:5.1/cards/GetChassisInfo" });
                if (!Array.isArray(chassis?.data?.cards)) throw new Error("Chassis data is unavailable");
                const cards = chassis.data.cards.filter((card) =>
                    Array.isArray(card?.value?.features) &&
                    (card.value.features.includes("ipinput") || card.value.features.includes("ipoutput"))
                );
                if (!cards.length || cards.some((card) => !Number.isInteger(card.value.slot))) {
                    throw new Error("Input service boards are unavailable");
                }
                const results = await Promise.all(cards.map((card) => api.post({
                    path: `board/${card.value.slot}/api/jsonrpc`,
                    method: "board:4.0/services/GetInputServices",
                    params: { query: { value: { servicePresence: "ALL" } } },
                })));
                if (results.some((result) => !Array.isArray(result?.data))) {
                    throw new Error("Internal source data is unavailable");
                }
                const inputServices = results.flatMap((result) => result.data);
                const ipInputs = [];
                if (inputId !== null) {
                    for (const card of cards.filter((item) => item.value.features.includes("ipinput"))) {
                        const slot = card.value.slot.toString(16);
                        const result = await api.post({
                            path: `board/${slot}/ui/firewall-gui/board/${slot}/api/jsonrpc`,
                            method: "ipGateway:1.56/input/GetInputs",
                        });
                        if (!Array.isArray(result?.data)) throw new Error("IP input data is unavailable");
                        ipInputs.push(...result.data);
                    }
                }
                return { internalSources: getInternalSources(inputServices), inputServices, ipInputs };
            },
        });
    } catch (error) {
        logger.error(`Failed to update decoder input for ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
