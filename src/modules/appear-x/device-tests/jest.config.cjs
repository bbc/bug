module.exports = {
    ...require("../jest.config.cjs"),
    rootDir: "..",
    globalSetup: "<rootDir>/device-tests/setup.js",
    testMatch: ["<rootDir>/device-tests/**/*.device.test.js"],
    testTimeout: 10000,
};
