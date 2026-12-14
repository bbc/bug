const express = require("express");
const router = express.Router();
const asyncHandler = require("express-async-handler");
const sankeyRange = require("@services/sankey-range");

router.get(
    "/download/:start/:end",
    asyncHandler(async (req, res) => {
        const result = await sankeyRange("download", parseInt(req.params.start), parseInt(req.params.end));
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/upload/:start/:end",
    asyncHandler(async (req, res) => {
        const result = await sankeyRange("upload", parseInt(req.params.start), parseInt(req.params.end));
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/internal/:start/:end",
    asyncHandler(async (req, res) => {
        const result = await sankeyRange("internal", parseInt(req.params.start), parseInt(req.params.end));
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

module.exports = router;
