const express = require("express");
const groupAdd = require("@services/group-add");
const groupDelete = require("@services/group-delete");
const groupRename = require("@services/group-rename");
const groupReorder = require("@services/group-reorder");
const groupSet = require("@services/group-set");
const groupAddButton = require("@services/group-addbutton");
const route = express.Router();
const asyncHandler = require("express-async-handler");

route.post("/reorder/:type/", asyncHandler(async (req, res) => {
    res.json({
        status: "success",
        data: await groupReorder(req.params?.type, req.body?.groups),
    });
}));

route.post("/set/:groupType/:groupIndex", asyncHandler(async (req, res) => {
    res.json({
        status: "success",
        data: await groupSet(req.params?.groupType, req.params?.groupIndex, req.body.buttons),
    });
}));

route.post("/:groupType", asyncHandler(async (req, res) => {
    res.json({
        status: "success",
        data: await groupAdd(req.params?.groupType, req.body?.groupName),
    });
}));

route.delete("/:type", asyncHandler(async (req, res) => {
    res.json({
        status: "success",
        data: await groupDelete(req.params?.type, req.body?.groupName),
    });
}));

route.post("/rename/:type", asyncHandler(async (req, res) => {
    res.json({
        status: "success",
        data: await groupRename(req.params?.type, req.body?.groupName, req.body?.newGroupName),
    });
}));

route.get("/addbutton/:type/:groupIndexes/:buttonIndex", asyncHandler(async (req, res) => {
    res.json({
        status: "success",
        data: await groupAddButton(req.params?.type, req.params?.groupIndexes, req.params?.buttonIndex),
    });
}));

module.exports = route;
