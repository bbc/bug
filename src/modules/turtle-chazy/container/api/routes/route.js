const express = require("express");
const deviceRoute = require("@services/device-route");
const asyncHandler = require("express-async-handler");
const route = express.Router();

route.post(
    "/:destinationIndex/:sourceIndex",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await deviceRoute(
                req.body?.destinationDevice,
                parseInt(req.params?.destinationIndex, 10),
                req.body?.sourceDevice,
                parseInt(req.params?.sourceIndex, 10)
            ),
        });
    })
);

module.exports = route;
