const express = require("express");
const router = express.Router();
const mikrotikFilterUpdate = require("@services/mikrotik-filterupdate");
const mikrotikOspfFilterUpdate = require("@services/mikrotik-ospffilterupdate");
const asyncHandler = require("express-async-handler");

router.post(
    "/update/:distance",
    asyncHandler(async (req, res) => {
        const result = await mikrotikFilterUpdate(req.params.distance, req.body?.routeComment);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/ospfupdate",
    asyncHandler(async (req, res) => {
        const result = await mikrotikOspfFilterUpdate(req.body?.routeComment);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

module.exports = router;
