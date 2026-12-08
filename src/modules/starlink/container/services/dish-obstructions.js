"use strict";

const mongoSingle = require("@core/mongo-single");
const obstructionPng = require("@utils/obstruction-png");

module.exports = async () => {
    const obstructionData = await mongoSingle.get("obstructions");
    const base64Image = await obstructionPng(obstructionData.snr, obstructionData.numRows, obstructionData.numCols);

    return {
        image: base64Image,
    };
};
