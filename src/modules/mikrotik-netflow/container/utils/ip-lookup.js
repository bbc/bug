"use strict";

const { LRUCache } = require("lru-cache");
const { isIP } = require("node:net");
const logger = require("@core/logger")(module);

const cache = new LRUCache({
  max: 5000,
  ttl: 24 * 60 * 60 * 1000, // 24 hours
});

const pending = new Map();

module.exports = async (ipAddress) => {
  if (!ipAddress || !isIP(ipAddress)) {
    throw new Error("Invalid IP address");
  }

  const ip = ipAddress.trim();

  // Return cached result
  const cached = cache.get(ip);
  if (cached) return cached;

  // Reuse an in-progress request
  if (pending.has(ip)) {
    return pending.get(ip);
  }

  const request = (async () => {
    try {
      const url = `https://free.freeipapi.com/api/json/${encodeURIComponent(ip)}`;

      const response = await fetch(url, {
        signal: AbortSignal.timeout(2500),
      });

      if (!response.ok) {
        logger.warning(`IP lookup API returned HTTP ${response.status}`);
        return {};
      }

      const data = await response.json();

      if (!data || data.error || data.isValid === false) {
        logger.warning(`IP lookup failed`);
        return {};
      }

      const parsedData = {
        organisation: data?.asnOrganization,
        asn: data?.asn,
      };
      cache.set(ip, parsedData);
      return parsedData;
    } finally {
      pending.delete(ip);
    }
  })();

  pending.set(ip, request);
  return request;
};
