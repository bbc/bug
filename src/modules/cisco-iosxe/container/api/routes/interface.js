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
const asyncHandler = require("express-async-handler");

const requireInterfaceId = (interfaceId) => {
    if (typeof interfaceId !== "string" || !interfaceId) {
        throw new Error("interfaceId is required");
    }
    return interfaceId;
};

router.all(
    "/",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceList(req.body.sortField, req.body.sortDirection, req.body.filters),
        });
    })
);

router.all(
    "/stack/:stackId",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceList(req.body.sortField, req.body.sortDirection, req.body.filters, req.params.stackId),
        });
    })
);

router.get(
    "/details",
    asyncHandler(async (req, res) => {
        const result = await interfaceGet(requireInterfaceId(req.query.interfaceId));
        res.json({
            status: result ? "success" : "failure",
            data: result,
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
                requireInterfaceId(req.query.interfaceId)
            ),
        });
    })
);

router.get(
    "/history/:start/:end",
    asyncHandler(async (req, res) => {
        const result = await interfaceHistory(
            requireInterfaceId(req.query.interfaceId),
            parseInt(req.params.start),
            parseInt(req.params.end)
        );
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/rename",
    asyncHandler(async (req, res) => {
        const result = await interfaceRename(
            requireInterfaceId(req.body.interfaceId),
            req.body.interfaceName
        );
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/setvlantrunk",
    asyncHandler(async (req, res) => {
        const result = await interfaceSetVlanTrunk(
            requireInterfaceId(req.body.interfaceId),
            req.body.untaggedVlan,
            req.body.taggedVlans
        );
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/setvlanaccess",
    asyncHandler(async (req, res) => {
        const result = await interfaceSetVlanAccess(
            requireInterfaceId(req.body.interfaceId),
            req.body.untaggedVlan
        );
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/enable",
    asyncHandler(async (req, res) => {
        const result = await interfaceEnable(requireInterfaceId(req.body.interfaceId));
        res.json({
            status: result ? "success" : "failure",
            data: null,
        });
    })
);

router.post(
    "/disable",
    asyncHandler(async (req, res) => {
        const result = await interfaceDisable(requireInterfaceId(req.body.interfaceId));
        res.json({
            status: result ? "success" : "failure",
            data: null,
        });
    })
);

router.post(
    "/protect",
    asyncHandler(async (req, res) => {
        const result = await interfaceProtect(requireInterfaceId(req.body.interfaceId));
        res.json({
            status: result ? "success" : "failure",
            data: null,
        });
    })
);

router.post(
    "/unprotect",
    asyncHandler(async (req, res) => {
        const result = await interfaceUnprotect(requireInterfaceId(req.body.interfaceId));
        res.json({
            status: result ? "success" : "failure",
            data: null,
        });
    })
);

module.exports = router;
