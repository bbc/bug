const express = require("express");
const asyncHandler = require("express-async-handler");
const codecDbGet = require("@services/codecdb-get");

const router = express.Router();

router.get(
    "/:streamType",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await codecDbGet(req.params.streamType),
        });
    })
);

module.exports = router;
