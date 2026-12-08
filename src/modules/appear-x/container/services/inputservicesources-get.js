const mongoSingle = require("@core/mongo-single");
const getConnectorIndex = require("@utils/connectorindex-get");
const logger = require("@core/logger")(module);

module.exports = async (encoderService) => {
    try {
        // fetch stuff from the database
        const mpegInputServices = await mongoSingle.get("mpegInputServices");
        if (!Array.isArray(mpegInputServices)) {
            throw new Error("Input service data is unavailable");
        }

        const connectorIndex = getConnectorIndex(encoderService);

        // apparently this is the only way to do this. Eugh.
        const inputServiceKey = `${encoderService?.value?.slot}:${connectorIndex}`;

        // get input services first - so we can use it to find outputs
        const inputService = mpegInputServices.find((is) => is.value.name === inputServiceKey);
        if (!inputService) {
            return { inputServiceKeys: [], outputServiceKeys: [] };
        }
        if (
            !Array.isArray(inputService.value.sources) ||
            inputService.value.sources.some((source) => typeof source?.key !== "string" || !source.key.trim())
        ) {
            throw new Error("Input service data contains invalid source IDs");
        }
        return {
            inputServiceKeys: inputService.value.sources.map((source) => source.key),
            outputServiceKeys: inputService.value.sources
                .filter((source) => source.value?.nodeType?.startsWith("Flow::FlowSource::ServiceSource::"))
                .map((source) => source.key),
        };
    } catch (error) {
        logger.error(`Failed to get input service sources: ${error?.stack || error?.message || error}`);
        throw error;
    }
};
