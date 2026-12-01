const processCxnStatus = require("@utils/process-cxnstatus");
const processCxnStatistics = require("@utils/process-cxnstatistics");
const processGroupStatistics = require("@utils/process-groupstatistics");
const fetchConnections = require("@utils/fetch-connections");
const fetchLoadedProgram = require("@utils/fetch-loadedprogram");
const logger = require("@core/logger")(module);

module.exports = async (props) => {
    for (const event of props?.payload ?? []) {
        const propsWithData = { ...props, event };
        switch (event._attributes.event) {
            case "statistics":
                await processCxnStatistics(propsWithData);
                await processGroupStatistics(propsWithData);
                break;
            case "cxn-status":
                await processCxnStatus(propsWithData);
                break;
            case "cxn-create":
                await fetchConnections(propsWithData);
                break;
            case "gpi-status-change":
                // we don't care
                break;
            case "cxn-live-prop":
                await fetchConnections(propsWithData);
                break;
            case "alarm-led-status-changed":
                // we don't care
                break;
            case "output-source-state":
                // don't know what this is. Ignore
                break;
            case "current-rules-changed":
                // nope
                break;
            case "reload-matrix":
                // not a chance
                break;
            case "prog-prop":
            case "group-prop-change":
                await fetchLoadedProgram(propsWithData);
                break;
            case "prog-loaded":
                // just loaded (or unloaded) a program
                await fetchLoadedProgram(propsWithData);
                break;
            case "prog-group-add-cxn":
                await fetchConnections(propsWithData);
                break;
            case "prog-group-remove-cxn":
                await fetchConnections(propsWithData);
                break;
            case "digest-change":
                // do nothing
                break;
            case "ref-level-changed":
                // do nothing
                break;
            case "connected-led-status-changed":
                // do nothing
                break;
            default:
                logger.warning(`unhandled event: ${JSON.stringify(event)}`);
                break;
        }
    }
};
