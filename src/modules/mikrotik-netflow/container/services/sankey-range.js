"use strict";

const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);
const formatSankey = require("@utils/sankey-format");

module.exports = async (direction = "download", startTime = null, endTime = null) => {
    try {
        if (endTime === null) {
            endTime = Date.now();
        }

        if (startTime === null) {
            startTime = endTime - 60 * 15 * 1000; // 5 mins
        }

        const accountingCollection = await mongoCollection("accounting");

        const pipeline = [
            {
                $match: {
                    startTime: {
                        $gte: new Date(startTime),
                        $lte: new Date(endTime),
                    },
                    direction: direction,
                },
            },
            {
                $facet: {
                    topSources: [
                        {
                            $group: {
                                _id: "$srcIp",
                                bytes: { $sum: "$bytes" },
                            },
                        },
                        { $sort: { bytes: -1 } },
                        { $limit: 10 },
                    ],
                    topDestinations: [
                        {
                            $group: {
                                _id: "$dstIp",
                                bytes: { $sum: "$bytes" },
                            },
                        },
                        { $sort: { bytes: -1 } },
                        { $limit: 10 },
                    ],
                    sourceToService: [
                        {
                            $group: {
                                _id: {
                                    source: "$srcIp",
                                    service: "$service",
                                },
                                bytes: { $sum: "$bytes" },
                            },
                        },
                    ],
                    serviceToDestination: [
                        {
                            $group: {
                                _id: {
                                    service: "$service",
                                    destination: "$dstIp",
                                },
                                bytes: { $sum: "$bytes" },
                            },
                        },
                    ],
                },
            },
        ];

        const [result] = await accountingCollection.aggregate(pipeline).toArray();

        return await formatSankey(result);
    } catch (err) {
        err.message = `${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    }
};
