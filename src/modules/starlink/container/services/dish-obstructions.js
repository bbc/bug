"use strict";

const mongoSingle = require("@core/mongo-single");
const obstructionPng = require("@utils/obstruction-png");

module.exports = async () => {
    const obstructionData = await mongoSingle.get("obstructions");
    let base64Image = "";

    if (obstructionData?.snr) {
        base64Image = await obstructionPng(obstructionData.snr, obstructionData.numRows, obstructionData.numCols);
    } else {
        base64Image = await obstructionPng(Array(123 * 123).fill(0), 123, 123);
    }

    return { image: base64Image }

};
