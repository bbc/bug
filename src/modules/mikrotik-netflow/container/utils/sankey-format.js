"use strict";

const logger = require("@core/logger")(module);
const dnsLookup = require("@utils/dns-lookup");

const getUnique = (array = [], key = "") => {
    const values = array.map((obj) => {
        return obj[key];
    });
    return values.filter((v, i) => {
        return values.indexOf(v) == i;
    });
};

const getUniqueObjects = (arr = [], key) => arr.filter((item, i) => arr.findIndex((x) => x[key] === item[key]) === i);

module.exports = async (result = {}) => {
    try {
        const topSources = new Set(result.topSources.map((item) => item._id));

        const topDestinations = new Set(result.topDestinations.map((item) => item._id));

        const sourceToServiceLinks = result.sourceToService.map((item) => ({
            source: topSources.has(item._id.source) ? `src:${item._id.source}` : `src:other`,
            target: item._id.service,
            type: "source",
            label: topSources.has(item._id.source) ? item._id.source : `Other`,
            value: item.bytes / 1e6,
        }));

        const serviceToDestinationLinks = result.serviceToDestination.map((item) => ({
            source: item._id.service,
            target: topDestinations.has(item._id.destination) ? `dst:${item._id.destination}` : `dst:other`,
            type: "destination",
            label: topDestinations.has(item._id.destination) ? item._id.destination : `Other`,
            value: item.bytes / 1e6,
        }));

        // hostname: await dnsLookup(item._id.source),

        const combinedLinks = new Map();
        const nodes = getUnique(sourceToServiceLinks, "target").map((item) => ({ name: item, column: 1, label: item }));

        for (const link of sourceToServiceLinks) {
            const key = `${link.source}|${link.target}`;

            if (!combinedLinks.has(key)) {
                nodes.push({
                    label: link.label,
                    name: link.source,
                    column: 0,
                });
                combinedLinks.set(key, {
                    source: link.source,
                    target: link.target,
                    label: link.label,
                    value: 0,
                });
            }

            combinedLinks.get(key).value += link.value;
        }

        for (const link of serviceToDestinationLinks) {
            const key = `${link.source}|${link.target}`;

            if (!combinedLinks.has(key)) {
                nodes.push({
                    label: link.label,
                    name: link.target,
                    column: 2,
                });
                combinedLinks.set(key, {
                    source: link.source,
                    target: link.target,
                    label: link.label,
                    value: 0,
                });
            }

            combinedLinks.get(key).value += link.value;
        }

        const links = [...combinedLinks.values()];

        return {
            nodes: getUniqueObjects(nodes, "name"),
            links,
        };
    } catch (error) {
        logger.error(error);
    }

    return {
        nodes: [],
        links: [],
    };
};
