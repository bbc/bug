"use strict";

const logger = require("@core/logger")(module);

module.exports = async ({ api, mongoSingle }) =>
    api.runTaskExclusive(async () => {
        try {
            await api.refreshSession();

            const mpegEncodeAudioProfiles = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/audioProfile/GetAudioProfiles",
            });
            await mongoSingle.set("mpegEncodeAudioProfiles", mpegEncodeAudioProfiles?.data, 60);

            const mpegEncodeVideoProfiles = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/videoProfile/GetVideoProfiles",
            });
            await mongoSingle.set("mpegEncodeVideoProfiles", mpegEncodeVideoProfiles?.data, 60);

            const mpegEncodeColorProfiles = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/colorProfile/GetColorProfiles",
            });
            await mongoSingle.set("mpegEncodeColorProfiles", mpegEncodeColorProfiles?.data, 60);

            const mpegEncodeVancProfiles = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/vancProfile/GetVancProfiles",
            });
            await mongoSingle.set("mpegEncodeVancProfiles", mpegEncodeVancProfiles?.data, 60);

            const mpegEncodeTestGeneratorProfiles = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/testGeneratorProfile/GetTestGeneratorProfiles",
            });
            await mongoSingle.set("mpegEncodeTestGeneratorProfiles", mpegEncodeTestGeneratorProfiles?.data, 60);

            const mpegEncoderServices = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/coderService/GetCoderServices",
            });
            await mongoSingle.set("mpegEncoderServices", mpegEncoderServices?.data, 60);

            const chassisInfo = await mongoSingle.get("chassisInfo");
            if (chassisInfo) {
                const ipCards =
                    chassisInfo?.cards.filter(
                        (card) => card.value.features.includes("ipinput") || card.value.features.includes("ipoutput")
                    ) || [];

                if (ipCards) {
                    const inputServicesArray = [];
                    for (const card of ipCards) {
                        const inputServices = await api.post({
                            path: `board/${card?.value?.slot}/api/jsonrpc`,
                            method: "board:4.0/services/GetInputServices",
                            params: { query: { value: { servicePresence: "ALL" } } },
                        });
                        inputServicesArray.push(...(inputServices?.data || []));
                    }
                    await mongoSingle.set("mpegInputServices", inputServicesArray, 60);

                    let ipOutputsArray = [];
                    for (const card of ipCards) {
                        const ipOutputs = await api.post({
                            path: `board/${card?.value?.slot}/api/jsonrpc`,
                            method: "ipGateway:1.31/output/GetOutputs",
                        });
                        ipOutputsArray = ipOutputsArray.concat(
                            ipOutputs?.data.map((output) => ({
                                ...output,
                                slot: card?.value?.slot,
                            }))
                        );
                    }
                    await mongoSingle.set("mpegIpOutputs", ipOutputsArray, 60);
                }
            }
        } catch (err) {
            logger.error(err.stack || err.message || err);
            throw err;
        }
    });
