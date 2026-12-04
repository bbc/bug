const express = require("express");
const router = express.Router();
const configGet = require("@core/config-get");
const configPut = require("@core/config-put");
const asyncHandler = require("express-async-handler");

router.get(
    "/",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await configGet(),
        });
    })
);

router.put(
    "/",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await configPut(req.workers, req.body),
        });
    })
);

module.exports = router;
