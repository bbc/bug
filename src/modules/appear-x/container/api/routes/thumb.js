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

// router.get("/:exampleId", async function (req, res, next) {
//     try {
//         res.json({
//             status: "success",
//             data: await exampleGet(req.params.exampleId),
//         });
//     } catch (error) {
//         console.log(error);
//         res.json({
//             status: "error",
//             message: "Failed to get example details",
//         });
//     }
// });

module.exports = router;
