"use strict";

const express = require("express");
const asyncHandler = require("express-async-handler");
const mpegDecoderServiceList = require("@services/mpegdecoderservice-list");
const mpegDecoderServiceSetEnabled = require("@services/mpegdecoderservice-setenabled");
const mpegDecoderServiceRename = require("@services/mpegdecoderservice-rename");
const router = express.Router();

router.all(
    "/",
    asyncHandler(async (_req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceList(),
        });
    })
);

router.get(
    "/:action(enable|disable)/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceSetEnabled(req.params.serviceId, req.params.action === "enable"),
        });
    })
);

router.post(
    "/rename/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceRename(req.params.serviceId, req.body?.serviceLabel),
        });
    })
);

module.exports = router;
