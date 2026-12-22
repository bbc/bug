const express = require("express");
const router = express.Router();
const encoderDraft = require("@services/mpegencoderservice-draft");
const localdataPending = require("@services/localdata-pending");
const asyncHandler = require("express-async-handler");

router.post(
    "/:serviceId",
    asyncHandler(async (req, res) => {
        const result = await encoderDraft.stage(req.params.serviceId, req.body);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/checkpending/:serviceId",
    asyncHandler(async (req, res) => {
        const result = await localdataPending(req.params.serviceId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/revert/:serviceId",
    asyncHandler(async (req, res) => {
        const result = await encoderDraft.cancel(req.params.serviceId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

module.exports = router;
