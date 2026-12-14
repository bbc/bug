const express = require("express");
const router = express.Router();
const mpegEncoderServiceDisable = require("@services/mpegencoderservice-disable");
const mpegEncoderServiceEnable = require("@services/mpegencoderservice-enable");
const mpegEncoderServiceRename = require("@services/mpegencoderservice-rename");
const mpegEncoderServiceList = require("@services/mpegencoderservice-list");
const mpegEncoderServiceGet = require("@services/mpegencoderservice-get");
const mpegEncoderServiceSave = require("@services/mpegencoderservice-save");
const mpegEncoderServiceSetVideoProfile = require("@services/mpegencoderservice-setvideoprofile");
const mpegEncoderServiceSetColorProfile = require("@services/mpegencoderservice-setcolorprofile");
const mpegEncoderServiceStatusGet = require("@services/mpegencoderservicestatus-get");
const asyncHandler = require("express-async-handler");

router.all(
    "/",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegEncoderServiceList(req?.body?.sortField, req?.body?.sortDirection, req?.body?.filters),
        });
    })
);

router.get(
    "/status/:panelId/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegEncoderServiceStatusGet(req.params.panelId, req.params.serviceId),
        });
    })
);

router.get(
    "/disable/:serviceId",
    asyncHandler(async (req, res) => {
        const result = await mpegEncoderServiceDisable(req.params.serviceId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/enable/:serviceId",
    asyncHandler(async (req, res) => {
        const result = await mpegEncoderServiceEnable(req.params.serviceId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/rename/:serviceId",
    asyncHandler(async (req, res) => {
        const result = await mpegEncoderServiceRename(req.params.serviceId, req.body?.serviceLabel);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/setcolorprofile/:serviceId",
    asyncHandler(async (req, res) => {
        const result = await mpegEncoderServiceSetColorProfile(req.params.serviceId, req.body?.profileId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/setvideoprofile/:serviceId",
    asyncHandler(async (req, res) => {
        const result = await mpegEncoderServiceSetVideoProfile(req.params.serviceId, req.body?.profileId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/:serviceId",
    asyncHandler(async (req, res) => {
        const result = await mpegEncoderServiceGet(req?.params?.serviceId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/save/:serviceId",
    asyncHandler(async (req, res) => {
        const result = await mpegEncoderServiceSave(req?.params?.serviceId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

module.exports = router;
