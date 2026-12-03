const express = require("express");
const router = express.Router();
const groupConnect = require("@services/group-connect");
const groupDisconnect = require("@services/group-disconnect");
const groupRename = require("@services/group-rename");
const asyncHandler = require("express-async-handler");
const groupListStatistics = require("@services/group-liststatistics");
const groupGetStatistics = require("@services/group-getstatistics");

router.put(
    "/name",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await groupRename(req.body?.programHandle, req.body?.groupId, req.body?.name),
        });
    })
);

router.post(
    "/connect",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await groupConnect(req.body?.groupId),
        });
    })
);

router.post(
    "/disconnect",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await groupDisconnect(req.body?.groupId),
        });
    })
);

router.get(
    "/statistics/",
    asyncHandler(async (_req, res) => {
        res.json({
            status: "success",
            data: await groupListStatistics(),
        });
    })
);

router.get(
    "/statistics/group",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await groupGetStatistics(req.query.groupId),
        });
    })
);

module.exports = router;
