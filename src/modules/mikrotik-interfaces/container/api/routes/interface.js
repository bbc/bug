const express = require("express");
const router = express.Router();
const interfaceCombinedList = require("../../services/interface-combinedlist");
const interfaceCombined = require("../../services/interface-combined");
const interfaceHistory = require("../../services/interface-history");
const interfaceLldp = require("../../services/interface-lldp");
const mikrotikInterfaceEnable = require("../../services/mikrotik-interfaceenable");
const mikrotikInterfaceDisable = require("../../services/mikrotik-interfacedisable");
const mikrotikInterfaceProtect = require("../../services/mikrotik-interfaceprotect");
const mikrotikInterfaceUnprotect = require("../../services/mikrotik-interfaceunprotect");
const mikrotikInterfaceRename = require("../../services/mikrotik-interfacerename");
const mikrotikInterfaceComment = require("../../services/mikrotik-interfacecomment");
const asyncHandler = require("express-async-handler");

router.get(
    "/",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceCombinedList(),
        });
    })
);

router.post(
    "/",
    asyncHandler(async (req, res) => {
        res.json({
            status: "success",
            data: await interfaceCombinedList(req.body.sortField, req.body.sortDirection, req.body.filters),
        });
    })
);

router.get(
    "/:interfaceId",
    asyncHandler(async (req, res) => {
        const result = await interfaceCombined(req.params.interfaceId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/history/:interfaceId",
    asyncHandler(async (req, res) => {
        const result = await interfaceHistory(req.params.interfaceId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/rename/:interfaceId",
    asyncHandler(async (req, res) => {
        const result = await mikrotikInterfaceRename(req.params.interfaceId, req.body?.interfaceName);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.post(
    "/comment/:interfaceId",
    asyncHandler(async (req, res) => {
        const result = await mikrotikInterfaceComment(req.params.interfaceId, req.body?.interfaceComment);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/history/:interfaceId/:start/:end",
    asyncHandler(async (req, res) => {
        const result = await interfaceHistory(
            req.params.interfaceId,
            parseInt(req.params.start),
            parseInt(req.params.end)
        );
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.all(
    "/lldp/:interfaceId",
    asyncHandler(async (req, res) => {
        const result = await interfaceLldp(req.params.interfaceId);
        res.json({
            status: result ? "success" : "failure",
            data: result,
        });
    })
);

router.get(
    "/enable/:interfaceId",
    asyncHandler(async (req, res) => {
        const result = await mikrotikInterfaceEnable(req.params.interfaceId);
        res.json({
            status: result ? "success" : "failure",
            data: null,
        });
    })
);

router.get(
    "/disable/:interfaceId",
    asyncHandler(async (req, res) => {
        const result = await mikrotikInterfaceDisable(req.params.interfaceId);
        res.json({
            status: result ? "success" : "failure",
            data: null,
        });
    })
);

router.get(
    "/protect/:interfaceId",
    asyncHandler(async (req, res) => {
        const result = await mikrotikInterfaceProtect(req.params.interfaceId);
        res.json({
            status: result ? "success" : "failure",
            data: null,
        });
    })
);

router.get(
    "/unprotect/:interfaceId",
    asyncHandler(async (req, res) => {
        const result = await mikrotikInterfaceUnprotect(req.params.interfaceId);
        res.json({
            status: result ? "success" : "failure",
            data: null,
        });
    })
);

module.exports = router;
