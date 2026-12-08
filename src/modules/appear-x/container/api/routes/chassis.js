const express = require("express");
const router = express.Router();
const chassisFeatures = require("@services/chassis-features");
const chassisIpInterfaces = require("@services/chassis-ipinterfaces");
const asyncHandler = require("express-async-handler");

router.get(
    "/features",
    asyncHandler(async (_req, res) => {
        res.json({
            status: "success",
            data: await chassisFeatures(),
        });
    })
);

router.get(
    "/ipinterfaces",
    asyncHandler(async (_req, res) => {
        res.json({
            status: "success",
            data: await chassisIpInterfaces(),
        });
    })
);

module.exports = router;
