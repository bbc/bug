const express = require("express");
const router = express.Router();
const programList = require("@services/program-list");
const programGetLoaded = require("@services/program-getloaded");
const programLoad = require("@services/program-load");
const asyncHandler = require("express-async-handler");

router.all(
    "/",
    asyncHandler(async (_req, res) => {
        res.json({
            status: "success",
            data: await programList(),
        });
    })
);

router.get(
    "/loaded",
    asyncHandler(async (_req, res) => {
        res.json({
            status: "success",
            data: await programGetLoaded(),
        });
    })
);

router.post(
    "/load",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await programLoad(req.body?.programHandle),
        });
    })
);

router.post(
    "/unload",
    asyncHandler(async (_req, res) => {
        res.json({
            status: "success",
            data: await programLoad("prg-00001"),
        });
    })
);

module.exports = router;
