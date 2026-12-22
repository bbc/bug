const mongoSingle = require("@core/mongo-single");
const localdataGet = require("@services/localdata-get");
const inputServiceSourcesGet = require("./inputservicesources-get");
const ipOutputsFilter = require("./ipoutputs-filter");
const isEditableOutput = require("@utils/mpegencoderoutput-editable");
const logger = require("@core/logger")(module);

module.exports = async (serviceId, useLocalData = true) => {
    if (useLocalData) {
        // check localdata first (because we may have unsaved changes)
        let localdata;
        try {
            localdata = await localdataGet(serviceId);
        } catch (error) {
            logger.error(`Failed to get local changes for service ${serviceId}: ${error?.stack || error?.message || error}`);
            throw error;
        }
        if (localdata) {
            return localdata;
        }
    }
    // get cards which do ip outputs (for when we want to add an output)
    let chassisInfo;
    try {
        chassisInfo = await mongoSingle.get("chassisInfo");
    } catch (error) {
        logger.error(`Failed to get chassis info for service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
    const ipOutputCards =
        chassisInfo?.cards
            .filter((c) => c.value.features.includes("ipoutput"))
            .map((c) => {
                return c.value.slot;
            });

    const returnObject = {
        encoderService: {},
        videoProfile: {},
        outputs: [],
        ipOutputCards: ipOutputCards,
    };

    // get the matching encoder service
    let allEncoderServices;
    try {
        allEncoderServices = await mongoSingle.get("mpegEncoderServices");
    } catch (error) {
        logger.error(`Failed to get encoder service ${serviceId}: ${error?.stack || error?.message || error}`);
        throw error;
    }
    returnObject.encoderService = allEncoderServices?.find((e) => e.key === serviceId);

    if (returnObject.encoderService) {
        // fetch stuff from the database
        let mpegEncodeVideoProfiles;
        let mpegEncodeTestGeneratorProfiles;
        try {
            mpegEncodeVideoProfiles = await mongoSingle.get("mpegEncodeVideoProfiles");
            mpegEncodeTestGeneratorProfiles = await mongoSingle.get("mpegEncodeTestGeneratorProfiles");
        } catch (error) {
            logger.error(`Failed to get profiles for encoder service ${serviceId}: ${error?.stack || error?.message || error}`);
            throw error;
        }

        // get video profile
        returnObject.videoProfile =
            mpegEncodeVideoProfiles?.find(
                (profile) => profile.key === returnObject.encoderService?.value?.video?.profile?.id
            );
        returnObject.originalVideoFormat = {
            vertical: returnObject.videoProfile?.value?.resolution?.vertical,
            fps: returnObject.videoProfile?.value?.resolution?.fps,
        };

        // get test generator profile
        returnObject.testGeneratorProfile =
            mpegEncodeTestGeneratorProfiles?.find(
                (profile) => profile.key === returnObject.encoderService?.value?.testGenerator?.value?.profile?.id
            );

        // fetch the guid of the matching input service
        const { inputServiceKeys, outputServiceKeys, outputsKnown } = await inputServiceSourcesGet(returnObject.encoderService);
        returnObject.inputServiceKeys = inputServiceKeys;
        returnObject.outputServiceKeys = outputServiceKeys;
        returnObject.outputsKnown = outputsKnown;

        // and now use that to fetch any matching outputs
        returnObject.outputs = outputsKnown ? await ipOutputsFilter(returnObject.inputServiceKeys) : [];
        returnObject.editableOutputKeys = returnObject.outputs.filter(isEditableOutput).map((output) => output.key);
        returnObject.original = structuredClone({
            encoderService: returnObject.encoderService,
            videoProfile: returnObject.videoProfile,
            outputs: returnObject.outputs,
        });
    }

    return returnObject;
};
