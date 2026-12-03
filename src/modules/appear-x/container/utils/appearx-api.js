"use strict";
const axios = require("axios");
const https = require("https");
const logger = require("@core/logger")(module);

module.exports = class AppearXAPI {
    constructor({ protocol = "https", host, port = 443, username, password, debug = false }) {
        this.opts = {
            protocol,
            host,
            port,
            username,
            password,
            debug,
        };

        this.token = "";
        this.taskQueue = Promise.resolve();
        this.agent = new https.Agent({
            rejectUnauthorized: false,
        });
    }

    runTaskExclusive = (task) => {
        const result = this.taskQueue.then(task);
        this.taskQueue = result.catch(() => {});
        return result;
    };

    refreshSession = async () => {
        const url = `${this.opts.protocol}://${this.opts.host}:${this.opts.port}/api/jsonrpc`;
        const jsonBody = {
            jsonrpc: "2.0",
            method: "mmi:1.0/authentication/RefreshSession",
            params: {},
            id: "login",
        };
        const response = await axios.post(url, jsonBody, {
            httpsAgent: this.agent,
            timeout: 5000,
            headers: { Authorization: `Bearer ${this.token}` },
        });
        if (response?.data?.error) {
            throw new Error(response.data.error.message || "Failed to refresh Appear X API session");
        }

        const accessToken = response?.data?.result?.accessToken;
        if (!accessToken) {
            throw new Error("Failed to refresh Appear X API session: no valid token returned");
        }
        this.token = accessToken;
        return true;
    };

    connect = async () => {
        const url = `${this.opts.protocol}://${this.opts.host}:${this.opts.port}/api/jsonrpc`;
        const jsonBody = {
            jsonrpc: "2.0",
            method: "authentication:1.0/BeginSession",
            params: {
                local: {
                    username: this.opts.username,
                    password: this.opts.password,
                },
            },
            id: "login",
        };
        const response = await axios.post(url, jsonBody, {
            httpsAgent: this.agent,
            timeout: 5000,
        });
        if (response?.data?.error) {
            throw new Error(response.data.error.message || "Failed to connect to Appear X API");
        }

        this.token = response?.data?.result?.accessToken;
        if (!this.token) {
            throw new Error("Failed to connect to AppearX API - no valid token returned");
        }
        logger.debug("connected to Appear X API");
        return true;
    };

    post = async ({ method, params = {}, path, id = 1 }) => {
        const url = `${this.opts.protocol}://${this.opts.host}:${this.opts.port}/${path}`;
        const jsonBody = {
            jsonrpc: "2.0",
            method: method,
            params: params,
            id: id,
        };

        const response = await axios.post(url, jsonBody, {
            httpsAgent: this.agent,
            timeout: 5000,
            headers: { Authorization: `Bearer ${this.token}` },
        });
        if (response?.data?.error) {
            throw new Error(response.data.error.message || `Appear X API request failed: ${method}`);
        }
        if (!Object.prototype.hasOwnProperty.call(response?.data || {}, "result")) {
            throw new Error(`Appear X API response did not contain a result: ${method}`);
        }
        return response.data.result;
    };
};
