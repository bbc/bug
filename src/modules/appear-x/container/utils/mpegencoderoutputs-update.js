const appearXApi = require("@utils/appearx-api");
const configGet = require("@core/config-get");
const isEditableOutput = require("@utils/mpegencoderoutput-editable");
const logger = require("@core/logger")(module);

module.exports = async (outputs, existingOutputs) => {
    try {
        const config = await configGet();
        if (!config) {
            logger.warning("Cannot update outputs without device configuration");
            return false;
        }

        // console.dir(outputs, { depth: null });
        // connect to API
        const XApi = new appearXApi({
            host: config.address,
            username: config.username,
            password: config.password,
        });

        if (await XApi.connect()) {
            // sort outputs into slots
            const outputsBySlot = {};

            for (const eachOutput of outputs) {
                if (!outputsBySlot[eachOutput.slot]) {
                    outputsBySlot[eachOutput.slot] = [];
                }
                outputsBySlot[eachOutput.slot].push(eachOutput);
            }

            // so ... this is a little more complex than I first thought. We need to compare this updated list to the existing, and
            // pathologically delete any missing outputs. Any new ones will just get created by the POST update request

            const outputIdsToDelete = [];
            const outputIdsToDeleteByCard = {};
            for (const eachOutput of existingOutputs.filter(isEditableOutput)) {
                if (!outputs.find((o) => o.key === eachOutput.key)) {
                    if (!outputIdsToDeleteByCard[eachOutput["slot"]]) {
                        outputIdsToDeleteByCard[eachOutput["slot"]] = [];
                    }
                    outputIdsToDeleteByCard[eachOutput["slot"]].push(eachOutput.key);
                    outputIdsToDelete.push(eachOutput.key);
                }
            }

            // update/add outputs
            for (const [cardIndex, eachObject] of Object.entries(outputsBySlot)) {
                logger.info(`Updating outputs on card ${cardIndex}`);

                // post value to device
                if (
                    !(await XApi.post({
                        path: `board/${cardIndex}/api/jsonrpc`,
                        method: "ipGateway:1.31/output/SetOutputs",
                        params: {
                            data: eachObject.map((o) => {
                                return {
                                    key: o.key,
                                    value: o.value,
                                };
                            }),
                        },
                        id: "SetOutputs",
                    }))
                ) {
                    logger.warning(`Failed to update outputs on card ${cardIndex}`);
                    return false;
                }
            }

            // delete any remaining
            for (const [cardIndex, outputIdArray] of Object.entries(outputIdsToDeleteByCard)) {
                logger.info(`Deleting ${outputIdArray.length} output(s) on card ${cardIndex}`);

                // post value to device
                if (
                    !(await XApi.post({
                        path: `board/${cardIndex}/api/jsonrpc`,
                        method: "ipGateway:1.31/output/DeleteOutputs",
                        params: {
                            ids: outputIdArray,
                        },
                        id: "DeleteOutputs",
                    }))
                ) {
                    logger.warning(`Failed to delete outputs on card ${cardIndex}`);
                    return false;
                }
            }

            return outputIdsToDelete;
        }
        logger.warning("Cannot update outputs: device connection failed");
        return false;
    } catch (error) {
        logger.error(`Failed to update outputs: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
