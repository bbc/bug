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
const mpegDecoderServiceAudioDraft = require("@services/mpegdecoderservice-audio-draft");
const mpegDecoderServiceOutputGet = require("@services/mpegdecoderservice-output-get");
const mpegDecoderServiceInputGet = require("@services/mpegdecoderservice-input-get");
const mpegDecoderServiceInputDraft = require("@services/mpegdecoderservice-input-draft");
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

router.get(
    "/audio/:serviceId/draft",
    asyncHandler(async (req, res) => {
        res.json({ status: "success", data: await mpegDecoderServiceAudioDraft.get(req.params.serviceId) });
    })
);

router.post(
    "/audio/:serviceId/draft",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceAudioDraft.stage(req.params.serviceId, req.body?.action, req.body?.uid),
        });
    })
);

router.delete(
    "/audio/:serviceId/draft",
    asyncHandler(async (req, res) => {
        res.json({ status: "success", data: await mpegDecoderServiceAudioDraft.cancel(req.params.serviceId) });
    })
);

router.post(
    "/audio/:serviceId/save",
    asyncHandler(async (req, res) => {
        res.json({ status: "success", data: await mpegDecoderServiceAudioDraft.save(req.params.serviceId) });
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
    "/input/:serviceId/draft",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: Object.hasOwn(req.body || {}, "newInput")
                ? await mpegDecoderServiceInputDraft.setNew(req.params.serviceId, req.body.newInput)
                : Object.hasOwn(req.body || {}, "updateInput")
                  ? await mpegDecoderServiceInputDraft.setUpdate(req.params.serviceId, req.body.updateInput)
                  : await mpegDecoderServiceInputDraft.set(req.params.serviceId, req.body?.sourceId),
        });
    })
);

router.get(
    "/input/:serviceId/draft",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceInputDraft.get(req.params.serviceId),
        });
    })
);

router.post(
    "/input/:serviceId/save",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await mpegDecoderServiceInputDraft.save(req.params.serviceId),
        });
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
