"use strict";

const logger = require("@core/logger")(module);
const heartbeat = require("@core/heartbeat");

const requireData = (result, method) => {
    if (!Array.isArray(result?.data)) {
        throw new Error(`${method} did not return an array of data`);
    }
    return result.data;
};

module.exports = async ({ api, mongoSingle }) =>
    api.runTaskExclusive(async () => {
        try {
            await api.refreshSession();

            const mpegEncodeAudioProfiles = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/audioProfile/GetAudioProfiles",
            });
            await mongoSingle.set("mpegEncodeAudioProfiles", requireData(mpegEncodeAudioProfiles, "GetAudioProfiles"), 60);

            const mpegEncodeVideoProfiles = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/videoProfile/GetVideoProfiles",
            });
            await mongoSingle.set("mpegEncodeVideoProfiles", requireData(mpegEncodeVideoProfiles, "GetVideoProfiles"), 60);

            const mpegEncodeColorProfiles = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/colorProfile/GetColorProfiles",
            });
            await mongoSingle.set("mpegEncodeColorProfiles", requireData(mpegEncodeColorProfiles, "GetColorProfiles"), 60);

            const mpegEncodeVancProfiles = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/vancProfile/GetVancProfiles",
            });
            if (!mpegEncodeVancProfiles || !Object.hasOwn(mpegEncodeVancProfiles, "data")) {
                throw new Error("GetVancProfiles did not return data");
            }
            await mongoSingle.set("mpegEncodeVancProfiles", mpegEncodeVancProfiles?.data, 60);

            const mpegEncodeTestGeneratorProfiles = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/testGeneratorProfile/GetTestGeneratorProfiles",
            });
            await mongoSingle.set("mpegEncodeTestGeneratorProfiles", requireData(mpegEncodeTestGeneratorProfiles, "GetTestGeneratorProfiles"), 60);

            const pollStartedAt = new Date();
            const mpegEncoderServices = await api.post({
                path: "mmi/service_encoderpool/api/jsonrpc",
                method: "Xger:2.65/coderService/GetCoderServices",
            });
            const encoderServices = requireData(mpegEncoderServices, "GetCoderServices");
            const lastUpdated = await mongoSingle.get("mpegEncoderServicesLastUpdated");
            if (!lastUpdated || new Date(lastUpdated) < pollStartedAt) {
                await mongoSingle.set("mpegEncoderServices", encoderServices, 60);
            }

            const chassisInfo = await mongoSingle.get("chassisInfo");
            if (!Array.isArray(chassisInfo?.cards)) {
                throw new Error("Chassis data is unavailable for encoder polling");
            }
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
                        inputServicesArray.push(...requireData(inputServices, "GetInputServices"));
                    }
                    await mongoSingle.set("mpegInputServices", inputServicesArray, 60);

                    let ipOutputsArray = [];
                    for (const card of ipCards) {
                        const ipOutputs = await api.post({
                            path: `board/${card?.value?.slot}/api/jsonrpc`,
                            method: "ipGateway:1.31/output/GetOutputs",
                        });
                        ipOutputsArray = ipOutputsArray.concat(
                            requireData(ipOutputs, "GetOutputs").map((output) => ({
                                ...output,
                                slot: card?.value?.slot,
                            }))
                        );
                    }
                    await mongoSingle.set("mpegIpOutputs", ipOutputsArray, 60);
                    logger.debug(
                        `updated MPEG encoder data: ${mpegEncoderServices.data.length} services, ` +
                        `${mpegEncodeVideoProfiles.data.length} video profiles, ${mpegEncodeAudioProfiles.data.length} audio profiles, ` +
                        `${mpegEncodeColorProfiles.data.length} color profiles, ${mpegEncodeTestGeneratorProfiles.data.length} test generator profiles, ` +
                        `${inputServicesArray.length} input services, ${ipOutputsArray.length} IP outputs`
                    );
                }
            }
            await heartbeat.set({ collectionName: "mpegEncoderHeartbeat" });
        } catch (err) {
            logger.error(err.stack || err.message || err);
            throw err;
        }
    });
