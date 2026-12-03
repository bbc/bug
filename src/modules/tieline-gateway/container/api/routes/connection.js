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
    "/auto-reconnect",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await connectionAutoReconnect(
                req.body?.programHandle,
                req.body?.groupId,
                req.body?.connectionId,
                req.body?.enabled
            ),
        });
    })
);

router.post(
    "/connect",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await connectionConnect(req.body?.connectionId),
        });
    })
);

router.post(
    "/disconnect",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await connectionDisconnect(req.body?.connectionId),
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
    "/by-id",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await connectionGet(req.query.connectionId),
        });
    })
);

module.exports = router;
