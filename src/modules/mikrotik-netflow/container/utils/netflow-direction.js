"use strict";

module.exports = (flow, wan) => {
    const { input_snmp, output_snmp } = flow;

    if (input_snmp !== wan && output_snmp === wan) {
        return "upload";
    }

    if (output_snmp !== wan && input_snmp === wan) {
        return "download";
    }

    if (input_snmp === wan && output_snmp === wan) {
        return "other";
    }

    return "internal";
};
