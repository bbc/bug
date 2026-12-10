const express = require("express");
const router = express.Router();
const asyncHandler = require("express-async-handler");
const dishReboot = require("@services/dish-reboot");
const dishStow = require("@services/dish-stow");
const dishUnstow = require("@services/dish-unstow");
const dishDiagnostics = require("@services/dish-diagnostics");
const dishStatus = require("@services/dish-status");
const dishStatusLatest = require("@services/dish-status-latest");
const dishLocation = require("@services/dish-location");
const dishObstructions = require("@services/dish-obstructions");

router.get(
    "/diagnostics",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishDiagnostics(),
        });
    })
);

router.get(
    "/location",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishLocation(),
        });
    })
);

router.get(
    "/obstructions",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishObstructions(),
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
    "/status",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishStatusLatest(),
        });
    })
);

router.get(
    "/status/:start/:end",
    asyncHandler(async (req, res) => {
        const result = await dishStatus(parseInt(req.params.start), parseInt(req.params.end));
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

module.exports = router;
