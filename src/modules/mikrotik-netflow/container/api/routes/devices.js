const express = require("express");
const router = express.Router();
const asyncHandler = require("express-async-handler");
const devicesGet = require("@services/devices-get");

router.post(
    "/:start/:end",
    asyncHandler(async (req, res) => {
        const result = await devicesGet(
            parseInt(req.params.start),
            parseInt(req.params.end),
            req?.body?.sortField,
            req?.body?.sortDirection,
            req?.body?.filters
        );
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/",
    asyncHandler(async (req, res) => {
        const result = await devicesGet(null, null, req?.body?.sortField, req?.body?.sortDirection, req?.body?.filters);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/",
    asyncHandler(async (req, res) => {
        const result = await devicesGet();
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

module.exports = router;
