const axios = require("axios");
const ValidationResult = require("@core/ValidationResult");
const AppearXAPI = require("@utils/appearx-api");
const logger = require("@core/logger")(module);
const { isValidHost, invalidAddress } = require("./validate-address");

const credentialsResult = (state, message) =>
    new ValidationResult(["username", "password"].map((field) => ({ field, state, message })));

module.exports = async ({ address, username, password } = {}) => {
    if (!isValidHost(address)) return invalidAddress();
    if (typeof username !== "string" || !username.trim() || typeof password !== "string" || !password) {
        return new ValidationResult([]);
    }

    const api = new AppearXAPI({ host: address, username, password, logConnection: false });
    try {
        await api.connect({ maxRedirects: 0 });
    } catch (error) {
        const status = error?.response?.status;
        logger.debug(`Appear X login validation failed (${status || error?.code || "API error"})`);
        if (axios.isAxiosError(error) && !error.response) {
            return new ValidationResult([
                { field: "address", state: false, message: "Could not reach the Appear X API." },
            ]);
        }
        return credentialsResult(false, "Could not log in to the Appear X API.");
    }

    return credentialsResult(true, "Logged in to the Appear X API.");
};
