module.exports = {
    ...require("../jest.config.cjs"),
    rootDir: "..",
    globalSetup: "<rootDir>/device-tests/setup.js",
    setupFiles: ["<rootDir>/device-test-shared/logging.js"],
    testMatch: ["<rootDir>/device-tests/**/*.device.test.js"],
    testTimeout: 10000,
    verbose: true,
};
