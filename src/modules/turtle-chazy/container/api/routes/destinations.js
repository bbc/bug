const express = require("express");
const destinationsList = require("@services/destinations-list");
const asyncHandler = require("express-async-handler");
const route = express.Router();

route.get(
    "/",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await destinationsList(req.query.destinationDevice),
        });
    })
);

module.exports = route;
