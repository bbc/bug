const express = require("express");
const router = express.Router();
const interfaceList = require("@services/interface-list");
const interfaceGet = require("@services/interface-get");
const interfaceGetFdb = require("@services/interface-getfdb");
const interfaceHistory = require("@services/interface-history");
const interfaceEnable = require("@services/interface-enable");
const interfaceDisable = require("@services/interface-disable");
const interfaceProtect = require("@services/interface-protect");
const interfaceUnprotect = require("@services/interface-unprotect");
const interfaceSetVlanTrunk = require("@services/interface-setvlantrunk");
const interfaceSetVlanAccess = require("@services/interface-setvlanaccess");
const interfaceRename = require("@services/interface-rename");
const interfacePoe = require("@services/interface-poe");
const asyncHandler = require("express-async-handler");

router.all(
    "/",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceList(req.body.sortField, req.body.sortDirection, req.body.filters),
        });
    })
);

router.get(
    "/details",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceGet(req.query.interfaceId),
        });
    })
);

router.all(
    "/fdb",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceGetFdb(
                req.body.sortField,
                req.body.sortDirection,
                req.body.filters,
                req.query.interfaceId
            ),
        });
    })
);

router.get(
    "/history/:start/:end",
    asyncHandler(async (req, res) => {
        const result = await interfaceHistory(
            req.query.interfaceId,
            parseInt(req.params.start, 10),
            parseInt(req.params.end, 10)
        );
        res.json({
            status: "success",
            data: result,
        });
    })
);

router.post(
    "/rename",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceRename(
                req.body.interfaceId,
                req.body.interfaceName
            ),
        });
    })
);

router.post(
    "/setvlantrunk",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceSetVlanTrunk(
                req.body.interfaceId,
                req.body.untaggedVlan,
                req.body.taggedVlans
            ),
        });
    })
);

router.post(
    "/setvlanaccess",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceSetVlanAccess(
                req.body.interfaceId,
                req.body.untaggedVlan
            ),
        });
    })
);

router.get(
    "/history",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceHistory(req.query.interfaceId),
        });
    })
);

router.post(
    "/enablepoe",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfacePoe(req.body.interfaceId, "enable"),
        });
    })
);

router.post(
    "/disablepoe",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfacePoe(req.body.interfaceId, "disable"),
        });
    })
);

router.post(
    "/enable",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceEnable(req.body.interfaceId),
        });
    })
);

router.post(
    "/disable",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceDisable(req.body.interfaceId),
        });
    })
);

router.post(
    "/protect",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceProtect(req.body.interfaceId),
        });
    })
);

router.post(
    "/unprotect",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceUnprotect(req.body.interfaceId),
        });
    })
);

module.exports = router;
