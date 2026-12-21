"use strict";

const express = require("express");
const asyncHandler = require("express-async-handler");
const mpegDecoderServiceList = require("@services/mpegdecoderservice-list");
const mpegDecoderServiceSetEnabled = require("@services/mpegdecoderservice-setenabled");
const mpegDecoderServiceRename = require("@services/mpegdecoderservice-rename");
const mpegDecodeColorProfileList = require("@services/mpegdecodecolorprofile-list");
const mpegDecoderServiceSetColorProfile = require("@services/mpegdecoderservice-setcolorprofile");
const mpegDecoderServiceSetLatency = require("@services/mpegdecoderservice-setlatency");
const mpegDecoderServiceStatusGet = require("@services/mpegdecoderservicestatus-get");
const mpegDecoderServiceAudioGet = require("@services/mpegdecoderservice-audio-get");
const mpegDecoderServiceDraft = require("@services/mpegdecoderservice-draft");
const mpegDecoderServiceOutputGet = require("@services/mpegdecoderservice-output-get");
const mpegDecoderServiceInputGet = require("@services/mpegdecoderservice-input-get");
const router = express.Router();

router.all(
    "/",
    asyncHandler(async (_req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceList(),
        });
    })
);

router.get(
    "/status/:panelId/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceStatusGet(req.params.panelId, req.params.serviceId),
        });
    })
);

router.get(
    "/audio/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceAudioGet(req.params.serviceId),
        });
    })
);

router.post(
    "/draft/:serviceId/audio",
    asyncHandler(async (req, res) => {
        res.json({ status: "success", data: await mpegDecoderServiceDraft.stageAudio(req.params.serviceId, req.body || {}) });
    })
);

router.get(
    "/output/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceOutputGet(req.params.serviceId),
        });
    })
);

router.post(
    "/draft/:serviceId/output",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceDraft.stageOutput(req.params.serviceId, req.body || {}),
        });
    })
);

router.get(
    "/input/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceInputGet(req.params.serviceId),
        });
    })
);

router.post(
    "/draft/:serviceId/input",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceDraft.stageInput(req.params.serviceId, req.body || {}),
        });
    })
);

router.get(
    "/draft/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({ status: "success", data: await mpegDecoderServiceDraft.get(req.params.serviceId) });
    })
);

router.post(
    "/draft/:serviceId/save",
    asyncHandler(async (req, res) => {
        res.json({ status: "success", data: await mpegDecoderServiceDraft.save(req.params.serviceId) });
    })
);

router.delete(
    "/draft/:serviceId",
    asyncHandler(async (req, res) => {
        await mpegDecoderServiceDraft.cancel(req.params.serviceId);
        res.json({ status: "success" });
    })
);

router.get(
    "/:action(enable|disable)/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceSetEnabled(req.params.serviceId, req.params.action === "enable"),
        });
    })
);

router.post(
    "/rename/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceRename(req.params.serviceId, req.body?.serviceLabel),
        });
    })
);

router.get(
    "/colorprofiles",
    asyncHandler(async (_req, res) => {
        res.json({ status: "success", data: await mpegDecodeColorProfileList() });
    })
);

router.post(
    "/setcolorprofile/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceSetColorProfile(req.params.serviceId, req.body?.profileId),
        });
    })
);

router.post(
    "/setlatency/:serviceId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceSetLatency(req.params.serviceId, req.body?.profileId, req.body?.latency),
        });
    })
);

module.exports = router;
