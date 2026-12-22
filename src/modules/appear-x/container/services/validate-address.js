const net = require("node:net");
const isValidAddress = require("@core/isValidAddress");
const ValidationResult = require("@core/ValidationResult");
const logger = require("@core/logger")(module);

const isValidHost = (address) => isValidAddress(address) && address === address.trim() && !net.isIPv6(address);
const invalidAddress = () =>
    new ValidationResult([{ field: "address", state: false, message: "Enter an IPv4 address or hostname." }]);

const validateAddress = async ({ address } = {}) => {
    if (!isValidHost(address)) return invalidAddress();

    const reachable = await new Promise((resolve) => {
        const socket = net.createConnection({ host: address, port: 443, timeout: 3000 });
        const finish = (state) => {
            socket.destroy();
            resolve(state);
        };
        socket.once("connect", () => finish(true));
        socket.once("timeout", () => {
            logger.debug("Appear X HTTPS port check timed out");
            finish(false);
        });
        socket.once("error", (error) => {
            logger.debug(`Appear X HTTPS port check failed (${error.code || "unknown error"})`);
            finish(false);
        });
    });

    return new ValidationResult([
        {
            field: "address",
            state: reachable,
            message: reachable ? "HTTPS port is reachable." : "Could not reach the HTTPS port (443).",
        },
    ]);
};

module.exports = { validateAddress, isValidHost, invalidAddress };
