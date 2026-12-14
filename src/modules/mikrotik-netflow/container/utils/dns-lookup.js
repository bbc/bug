"use strict";

const dns = require("node:dns").promises;
const { LRUCache } = require("lru-cache");

const reverseDnsCache = new LRUCache({
    max: 10_000,
    ttl: 1000 * 60 * 60, // 1 hour
});

module.exports = async (ip) => {
    const cached = reverseDnsCache.get(ip);

    if (cached !== undefined) {
        return cached;
    }

    try {
        const hostnames = await dns.reverse(ip);
        reverseDnsCache.set(ip, hostnames);
        return hostnames[0] || ip;
    } catch (err) {
        if (err.code === "ENOTFOUND" || err.code === "ENODATA") {
            reverseDnsCache.set(ip, []);
        }
    }
    return ip;
};
