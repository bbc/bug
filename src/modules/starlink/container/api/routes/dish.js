const express = require("express");
const router = express.Router();
const asyncHandler = require("express-async-handler");
const dishReboot = require("@services/dish-reboot");
const dishStow = require("@services/dish-stow");
const dishUnstow = require("@services/dish-unstow");
const dishStats = require("@services/dish-stats");
const dishStatus = require("@services/dish-status");

router.get(
    "/status",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishStatus(),
        });
    })
);

router.get(
    "/reboot",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishReboot(),
        });
    })
);

router.get(
    "/stow",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishStow(),
        });
    })
);

router.get(
    "/unstow",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishUnstow(),
        });
    })
);

router.get(
    "/stats/:start/:end",
    asyncHandler(async (req, res) => {
        const result = await dishStats(parseInt(req.params.start), parseInt(req.params.end));
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

module.exports = router;
