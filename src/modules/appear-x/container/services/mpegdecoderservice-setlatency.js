"use strict";

const mongoSingle = require("@core/mongo-single");
const configGet = require("@core/config-get");
const AppearXApi = require("@utils/appearx-api");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, profileId, latency) => {
    try {
        if (typeof profileId !== "string" || !profileId.trim() || !["NORMAL", "LOW", "ULL"].includes(latency)) {
            throw new Error("Invalid decoder video profile or latency");
        }
        const config = await configGet();
        if (!config) throw new Error("Device configuration is unavailable");
        const api = new AppearXApi({ host: config.address, username: config.username, password: config.password });
        if (!(await api.connect())) throw new Error("Device connection failed");
        const path = "mmi/service_decoderpool/api/jsonrpc";
        const services = await api.post({ path, method: "Xger:2.65/coderService/GetCoderServices" });
        if (!Array.isArray(services?.data)) throw new Error("Decoder service data is unavailable");
        const service = services.data.find((entry) => entry.key === serviceId && entry.value?.coderType === "DECODER");
        const reference = service?.value?.video?.profile;
        if (reference?.id !== profileId) throw new Error("Decoder video profile has changed or is unavailable");
        if (reference.cpy && (typeof reference.cpy !== "object" || Array.isArray(reference.cpy) ||
            Object.keys(reference.cpy).length > 0)) {
            throw new Error("Decoder video profile has a custom copy; use the Appear UI");
        }
        const profiles = await api.post({ path, method: "Xger:2.65/videoProfile/GetVideoProfiles" });
        if (!Array.isArray(profiles?.data)) throw new Error("Decoder video profiles are unavailable");
        const profile = profiles.data.find((entry) => entry.key === profileId);
        if (profile?.value?.profileType !== "DECODER" || !["NORMAL", "LOW", "ULL"].includes(profile.value.latency)) {
            throw new Error("Decoder video profile is unavailable or unsupported");
        }
        const updatedProfile = { ...profile, value: { ...profile.value, latency } };
        const result = await api.post({
            path,
            method: "Xger:2.65/videoProfile/SetVideoProfiles",
            params: { data: [updatedProfile] },
        });
        if (!result) throw new Error("Device did not confirm the decoder video profile update");
        await mongoSingle.set("mpegDecodeVideoProfilesLastUpdated", new Date(), 60);
        if (!(await mongoSingle.set("mpegDecodeVideoProfiles",
            profiles.data.map((entry) => entry.key === profileId ? updatedProfile : entry), 60))) {
            throw new Error("Failed to update decoder video profile cache after updating the device");
        }
        logger.info(`Updated latency for decoder video profile ${profileId}`);
        return true;
    } catch (error) {
        logger.error(`Failed to set decoder latency: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
