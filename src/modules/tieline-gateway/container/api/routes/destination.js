const express = require("express");
const router = express.Router();
const destinationUpdate = require("@services/destination-update");
const asyncHandler = require("express-async-handler");

router.put(
    "/",
    asyncHandler(async (req, res) => {
        const { programHandle, groupId, connectionId, updateParams } = req.body || {};
        res.json({
            status: "success",
            data: await destinationUpdate(programHandle, groupId, connectionId, updateParams),
        });
    })
);

module.exports = router;
