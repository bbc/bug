const express = require("express");
const router = express.Router();
const connectionConnect = require("@services/connection-connect");
const connectionDisconnect = require("@services/connection-disconnect");
const connectionAutoReconnect = require("@services/connection-auto-reconnect");
const asyncHandler = require("express-async-handler");
const connectionListStatistics = require("@services/connection-liststatistics");
const connectionList = require("@services/connection-list");
const connectionGet = require("@services/connection-get");

router.put(
    "/:programHandle/:groupId/:connectionId/auto-reconnect",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await connectionAutoReconnect(
                req.params.programHandle,
                req.params.groupId,
                req.params.connectionId,
                req.body?.enabled
            ),
        });
    })
);

router.get(
    "/connect/:connectionId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await connectionConnect(req.params.connectionId),
        });
    })
);

router.get(
    "/disconnect/:connectionId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await connectionDisconnect(req.params.connectionId),
        });
    })
);

router.all(
    "/statistics/",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await connectionListStatistics(),
        });
    })
);

router.all(
    "/",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await connectionList(),
        });
    })
);

router.get(
    "/:connectionId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await connectionGet(req.params.connectionId),
        });
    })
);

module.exports = router;
