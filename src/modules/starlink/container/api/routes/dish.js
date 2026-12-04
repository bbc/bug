const express = require("express");
const router = express.Router();
const asyncHandler = require("express-async-handler");
const dishReboot = require("@services/dish-reboot");
const dishStow = require("@services/dish-stow");
const dishUnstow = require("@services/dish-unstow");

router.post(
    "/reboot",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishReboot(),
        });
    })
);

router.post(
    "/stow",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishStow(),
        });
    })
);

router.post(
    "/unstow",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await dishUnstow(),
        });
    })
);

module.exports = router;
