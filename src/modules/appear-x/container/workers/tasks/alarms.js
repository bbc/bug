
const logger = require("@core/logger")(module);

module.exports = async ({ api, mongoSingle }) =>
    api.runTaskExclusive(async () => {
        try {
            await api.refreshSession();

            const alarms = await api.post({
                path: "mmi/api/jsonrpc",
                method: "mmi:5.1/alarms/GetActiveAlarms",
                params: {
                    query: {},
                },
            });

            if (alarms?.data) {
                const mappedAlarms = alarms.data.map((alarm) => {
                    const message = [];
                    if (alarm.details) {
                        message.push(alarm.details);
                    } else {
                        message.push(alarm.alarmDescription);
                    }
                    if (alarm.configObjectLabel) {
                        message.push(alarm.configObjectLabel);
                    }

                    return {
                        id: alarm.alarmId,
                        name: alarm.alarmName,
                        severity: alarm.severity,
                        message: message.join(" - "),
                        objectId: alarm.configObjectId,
                        date: new Date(parseInt(`${alarm.timeSet}000`, 10)),
                    };
                });
                await mongoSingle.set("alarms", mappedAlarms || [], 10);
                logger.debug(`updated ${mappedAlarms.length} active alarms`);
            }
        } catch (err) {
            logger.error(err.stack || err.message || err);
            throw err;
        }
    });
