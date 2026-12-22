const localdataSet = require("@services/localdata-set");
const localdataRevert = require("@services/localdata-revert");
const save = require("@services/mpegencoderservice-save");

const busy = new Set();

const withLock = async (serviceId, action) => {
    if (busy.has(serviceId)) throw new Error("Encoder changes are already being updated");
    busy.add(serviceId);
    try {
        return await action();
    } finally {
        busy.delete(serviceId);
    }
};

module.exports = {
    stage: (serviceId, data) => withLock(serviceId, () => localdataSet(serviceId, data)),
    save: (serviceId) => withLock(serviceId, () => save(serviceId)),
    cancel: (serviceId) => withLock(serviceId, () => localdataRevert(serviceId)),
};
