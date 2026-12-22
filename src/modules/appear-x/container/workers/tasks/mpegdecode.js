"use strict";

const logger = require("@core/logger")(module);

const requireData = (result, method) => {
    if (!Array.isArray(result?.data)) {
        throw new Error(`${method} did not return an array of data`);
    }
    return result.data;
};

module.exports = async ({ api, mongoSingle }) =>
    api.runTaskExclusive(async () => {
        try {
            const chassisInfo = await mongoSingle.get("chassisInfo");
            if (!Array.isArray(chassisInfo?.cards)) {
                throw new Error("Chassis data is unavailable for decoder polling");
            }
            if (!chassisInfo.cards.some((card) => card.value.features.includes("decoder"))) {
                return;
            }

            await api.refreshSession();

            const servicesPollStartedAt = new Date();
            const decoderServices = requireData(await api.post({
                path: "mmi/service_decoderpool/api/jsonrpc",
                method: "Xger:2.65/coderService/GetCoderServices",
            }), "GetCoderServices");
            const profilesPollStartedAt = new Date();
            const videoProfiles = requireData(await api.post({
                path: "mmi/service_decoderpool/api/jsonrpc",
                method: "Xger:2.65/videoProfile/GetVideoProfiles",
            }), "GetVideoProfiles");

            try {
                const colorProfiles = requireData(await api.post({
                    path: "mmi/service_decoderpool/api/jsonrpc",
                    method: "Xger:2.65/colorProfile/GetColorProfiles",
                }), "GetColorProfiles");
                await mongoSingle.set("mpegDecodeColorProfiles", colorProfiles, 60);
            } catch (error) {
                await mongoSingle.set("mpegDecodeColorProfiles", null, 60);
                logger.warning(`Failed to get decoder color profiles: ${error?.stack || error?.message || error}`);
            }

            try {
                const testProfiles = requireData(await api.post({
                    path: "mmi/service_decoderpool/api/jsonrpc",
                    method: "Xger:2.65/testGeneratorProfile/GetTestGeneratorProfiles",
                }), "GetTestGeneratorProfiles");
                await mongoSingle.set("mpegDecodeTestGeneratorProfiles", testProfiles, 60);
            } catch (error) {
                await mongoSingle.set("mpegDecodeTestGeneratorProfiles", null, 60);
                logger.warning(`Failed to get decoder test generator profiles: ${error?.stack || error?.message || error}`);
            }

            let decoderStatuses = [];
            const query = decoderServices
                .filter((service) => service.value.coderType === "DECODER")
                .map((service) => ({ id: service.key, slot: service.value.slot }));
            if (query.length > 0) {
                try {
                    decoderStatuses = requireData(await api.post({
                        path: "mmi/service_decoderpool/api/jsonrpc",
                        method: "Xger:2.65/serviceStatus/GetServiceStatus",
                        params: { query },
                    }), "GetServiceStatus");
                } catch (error) {
                    logger.warning(`Failed to get decoder video status: ${error?.stack || error?.message || error}`);
                }
            }

            const inputDataPollStartedAt = new Date();
            const ipInputs = [];
            const inputServices = [];
            const ipInputUsage = [];
            let ipInputUsageKnown = true;
            for (const card of chassisInfo.cards) {
                if (!card.value.features.includes("ipinput") && !card.value.features.includes("ipoutput")) {
                    continue;
                }

                const slot = card.value.slot;
                const services = await api.post({
                    path: `board/${slot}/api/jsonrpc`,
                    method: "board:4.0/services/GetInputServices",
                    params: { query: { value: { servicePresence: "ALL" } } },
                });
                inputServices.push(...requireData(services, "GetInputServices"));

                if (card.value.features.includes("ipinput")) {
                    const hexSlot = slot.toString(16);
                    const inputs = await api.post({
                        path: `board/${hexSlot}/ui/firewall-gui/board/${hexSlot}/api/jsonrpc`,
                        method: "ipGateway:1.56/input/GetInputs",
                    });
                    const inputEntries = requireData(inputs, "GetInputs");
                    let inputStatuses;
                    try {
                        const status = await api.post({
                            path: `board/${hexSlot}/ui/firewall-gui/board/${hexSlot}/api/jsonrpc`,
                            method: "ipGateway:1.47/status/GetIpInputStatus",
                            params: { ids: [] },
                        });
                        if (!status?.data || typeof status.data !== "object") {
                            throw new Error("GetIpInputStatus did not return status data");
                        }
                        inputStatuses = Array.isArray(status.data)
                            ? Object.fromEntries(status.data.map((entry) => [entry.key, entry.value]))
                            : status.data;
                    } catch (error) {
                        logger.warning(`Failed to get IP input status for slot ${slot}: ${error?.stack || error?.message || error}`);
                    }
                    ipInputs.push(...inputEntries.map((input) => ({
                        ...input,
                        slot,
                        status: inputStatuses?.[input.key] ?? null,
                    })));
                    if (inputEntries.length > 0) {
                        try {
                            const usage = requireData(await api.post({
                                path: `board/${hexSlot}/ui/firewall-gui/board/${hexSlot}/api/jsonrpc`,
                                method: "ipGateway:1.56/input/CheckUsageInputs",
                                params: { ids: inputEntries.map((input) => input.key) },
                            }), "CheckUsageInputs");
                            const inputIds = new Set(inputEntries.map((input) => input.key));
                            if (
                                usage.length !== inputIds.size ||
                                new Set(usage.map((entry) => entry?.key)).size !== usage.length ||
                                usage.some((entry) =>
                                    !inputIds.has(entry?.key) || typeof entry?.value !== "boolean"
                                )
                            ) {
                                throw new Error("CheckUsageInputs returned incomplete or invalid data");
                            }
                            ipInputUsage.push(...usage);
                        } catch (error) {
                            ipInputUsageKnown = false;
                            logger.warning(
                                `Failed to check IP input usage for slot ${slot}: ${error?.stack || error?.message || error}`
                            );
                        }
                    }
                }
            }

            const servicesLastUpdated = await mongoSingle.get("mpegDecoderServicesLastUpdated");
            if (!servicesLastUpdated || new Date(servicesLastUpdated) < servicesPollStartedAt) {
                await mongoSingle.set("mpegDecoderServices", decoderServices, 60);
            }
            const profilesLastUpdated = await mongoSingle.get("mpegDecodeVideoProfilesLastUpdated");
            if (!profilesLastUpdated || new Date(profilesLastUpdated) < profilesPollStartedAt) {
                await mongoSingle.set("mpegDecodeVideoProfiles", videoProfiles, 60);
            }
            await mongoSingle.set("mpegDecoderServiceStatus", decoderStatuses, 60);
            const inputDataLastUpdated = await mongoSingle.get("mpegDecoderInputDataLastUpdated");
            if (!inputDataLastUpdated || new Date(inputDataLastUpdated) < inputDataPollStartedAt) {
                await mongoSingle.set("mpegDecoderInputServices", inputServices, 60);
                await mongoSingle.set("mpegIpInputs", ipInputs, 60);
                await mongoSingle.set("mpegIpInputUsage", ipInputUsageKnown ? ipInputUsage : null, 60);
            }
            logger.debug(
                `updated MPEG decoder data: ${decoderServices.length} services, ${videoProfiles.length} video profiles, ` +
                `${inputServices.length} input services, ${ipInputs.length} IP inputs`
            );
        } catch (err) {
            logger.error(err.stack || err.message || err);
            throw err;
        }
    });
