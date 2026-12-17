"use strict";

const { Address4, Address6 } = require("ip-address");

const isInternalNetwork = (ip, internalNetworks = []) => {
    try {
        const address = ip.includes(":")
            ? new Address6(ip)
            : new Address4(ip);

        if (!address.isCorrect()) return false;

        return internalNetworks.some(prefix => {
            const network = prefix.includes(":")
                ? new Address6(prefix)
                : new Address4(prefix);

            return network.isCorrect() &&
                address.isInSubnet(network);
        });

    } catch (error) {
        return false;
    }
}

module.exports = (flow, internalNetworks = []) => {
    // Determine original address ownership
    const originalSrcInternal = isInternalNetwork(flow.ipv4_src_addr || flow.ipv6_src_addr, internalNetworks);
    const originalDstInternal = isInternalNetwork(flow.ipv4_dst_addr || flow.ipv6_dst_addr, internalNetworks);

    // Determine translated address ownership
    const translatedSrcInternal = isInternalNetwork(flow.postNATSourceIPv4Address, internalNetworks);
    const translatedDstInternal = isInternalNetwork(flow.postNATDestinationIPv4Address, internalNetworks);

    if (translatedSrcInternal && translatedDstInternal) {
        return "internal";
    }

    if (translatedSrcInternal && !translatedDstInternal) {
        return "upload";
    }

    if (!translatedSrcInternal && translatedDstInternal) {
        return "download";
    }

    if (originalSrcInternal && originalDstInternal) {
        return "internal";
    }

    if (originalSrcInternal && !originalDstInternal) {
        return "upload";
    }

    if (!originalSrcInternal && originalDstInternal) {
        return "download";
    }

    return "external";
};