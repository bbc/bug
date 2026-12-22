"use strict";

const { getInputPaths } = require("@utils/mpegdecoder-inputs");
const logger = require("@core/logger")(module);

let writeQueue = Promise.resolve();

module.exports = (api, paths, currentInput, write) => {
    const result = writeQueue.then(async () => {
        logger.debug("Checking IP input destinations before writing");
        const chassis = await api.post({ path: "mmi/api/jsonrpc", method: "mmi:5.1/cards/GetChassisInfo" });
        if (!Array.isArray(chassis?.data?.cards) ||
            chassis.data.cards.some((card) => !Array.isArray(card?.value?.features))) {
            throw new Error("Cannot check IP input destinations: chassis data is unavailable");
        }
        const cards = chassis.data.cards.filter((card) => card.value.features.includes("ipinput"));
        if (!cards.length || cards.some((card) => !Number.isInteger(card.value.slot)) ||
            new Set(cards.map((card) => card.value.slot)).size !== cards.length) {
            throw new Error("Cannot check IP input destinations: input boards are unavailable or ambiguous");
        }
        const results = await Promise.all(cards.map((card) => {
            const slot = card.value.slot.toString(16);
            return api.post({
                path: `board/${slot}/ui/firewall-gui/board/${slot}/api/jsonrpc`,
                method: "ipGateway:1.56/input/GetInputs",
            });
        }));
        for (const [index, result] of results.entries()) {
            if (!Array.isArray(result?.data)) {
                throw new Error("Cannot check IP input destinations: input data is unavailable");
            }
            for (const input of result.data) {
                if (typeof input?.key !== "string" || !input.key.trim()) {
                    throw new Error("Cannot check IP input destinations: input data is incomplete");
                }
                if (input.key === currentInput?.id && cards[index].value.slot === currentInput.slot) continue;
                const transport = input.value?.transportSettings;
                if (!transport || typeof transport !== "object" || Array.isArray(transport) ||
                    Object.keys(transport).length !== 1) {
                    throw new Error("Cannot check IP input destinations: input transport is unavailable");
                }
                if (!Object.hasOwn(transport, "udp")) continue;
                const existing = getInputPaths(input);
                if (!existing.addressesKnown) {
                    throw new Error("Cannot check IP input destinations: UDP input data is incomplete");
                }
                for (const path of paths) {
                    if (existing.paths.some((item) =>
                        item.destination.address === path.address && item.destination.port === path.port
                    )) {
                        const error = new Error(
                            `IP address ${path.address} and port ${path.port} are already used by another IP input`
                        );
                        error.code = "IP_INPUT_CONFLICT";
                        throw error;
                    }
                }
            }
        }
        return write();
    });
    writeQueue = result.then(() => undefined, () => undefined);
    return result;
};
