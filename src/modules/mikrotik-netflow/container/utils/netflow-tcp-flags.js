"use strict";

module.exports = (flag) => {
    const flags = {
        0: [],
        1: ["FIN"],
        2: ["SYN"],
        4: ["RST"],
        8: ["PSH"],
        16: ["ACK"],
        32: ["URG"],
        18: ["SYN", "ACK"],
        24: ["ACK", "PSH"],
        25: ["FIN", "PSH", "ACK"],
        20: ["RST", "ACK"],
    };

    return flags[flag] || [flag];
};
