"use strict";

const connect = require("./connection");

module.exports = async () => {
    const { host, token } = await connect();
    process.env.APPEAR_X_TEST_HOST = host;
    process.env.APPEAR_X_TEST_TOKEN = token;
};
