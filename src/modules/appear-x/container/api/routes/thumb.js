const express = require("express");
const router = express.Router();
const thumbGet = require("@services/thumb-get");
const asyncHandler = require("express-async-handler");

router.get(
    "/:board/:slot",
    asyncHandler(async (req, res) => {
        const thumb = await thumbGet(req.params.board, req.params.slot);
        res.writeHead(200, {
            "Content-Type": "image/png",
            "Content-Length": thumb.length,
        });
        res.end(thumb);
    })
);

module.exports = router;
