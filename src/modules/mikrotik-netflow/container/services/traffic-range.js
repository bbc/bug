"use strict";

const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);

module.exports = async (startTime = null, endTime = null) => {
    try {
        if (endTime === null) {
            endTime = Date.now();
        }

        if (startTime === null) {
            startTime = endTime - 60 * 15 * 1000; // 15 minutes
        }

        const accountingCollection = await mongoCollection("accounting");

        const pipeline = [
            {
                $match: {
                    startTime: {
                        $gte: new Date(startTime),
                        $lte: new Date(endTime),
                    },
                    direction: { $in: ["upload", "download"] },
                },
            },
            {
                $project: {
                    ip: {
                        $cond: [{ $eq: ["$direction", "upload"] }, "$srcIp", "$dstIp"],
                    },
                    direction: 1,
                    bytes: 1,
                    packets: 1,
                    latestTime: "$endTime",
                },
            },
            {
                $sort: {
                    latestTime: -1,
                },
            },
            {
                $group: {
                    _id: "$ip",

                    uploadBytes: {
                        $sum: {
                            $cond: [{ $eq: ["$direction", "upload"] }, "$bytes", 0],
                        },
                    },
                    downloadBytes: {
                        $sum: {
                            $cond: [{ $eq: ["$direction", "download"] }, "$bytes", 0],
                        },
                    },
                    uploadPackets: {
                        $sum: {
                            $cond: [{ $eq: ["$direction", "upload"] }, "$packets", 0],
                        },
                    },
                    downloadPackets: {
                        $sum: {
                            $cond: [{ $eq: ["$direction", "download"] }, "$packets", 0],
                        },
                    },

                    latestUploadBytes: {
                        $first: {
                            $cond: [{ $eq: ["$direction", "upload"] }, "$bytes", null],
                        },
                    },
                    latestDownloadBytes: {
                        $first: {
                            $cond: [{ $eq: ["$direction", "download"] }, "$bytes", null],
                        },
                    },

                    flowCount: { $sum: 1 },
                },
            },
            {
                $project: {
                    _id: 0,
                    ip: "$_id",
                    uploadBytes: 1,
                    downloadBytes: 1,
                    totalBytes: {
                        $add: ["$uploadBytes", "$downloadBytes"],
                    },
                    uploadPackets: 1,
                    downloadPackets: 1,
                    latestUploadBytes: 1,
                    latestDownloadBytes: 1,
                    flowCount: 1,
                },
            },
            {
                $sort: {
                    totalBytes: -1,
                },
            },
        ];

        return await accountingCollection.aggregate(pipeline).toArray();
    } catch (err) {
        err.message = `${err.stack || err.message}`;
        logger.error(err.message);
        throw err;
    }
};
