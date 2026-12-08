"use strict";

const mongoSingle = require("@core/mongo-single");
const obstructionPng = require("@utils/obstruction-png");

module.exports = async () => {
    const obstructionData = await mongoSingle.get("obstructions");
    const base64Image = await obstructionPng(obstructionData.snr, obstructionData.numRows, obstructionData.numCols);

    const exampleImage =
        "iVBORw0KGgoAAAANSUhEUgAAAHsAAAB7CAYAAABUx/9/AAACNklEQVR4Ae3By7EUQQxFwXOFPTgkaxhn5BAGiWDxVvxeEFPV6q6biZmZmZmZmZmZmZmZmZmZ2UDiiZrkf4jiwcTdNclKongIcUdNcgVR3Ji4iyaZQhQ3JO6gSSYSxY2IyZrkLkQxnJioSe5IFIOJSZrkCUTRJKIYJJiiSZ6iST40yRDBBE3yZE0ygLhak5xCFBcSV2qS04jiIuIqTXIqUVwgsP2a5ALBFZrEtgvsGk2yWbBbk9glAjtGsFOT2N81SZMsENg8olhA7NIk9itR/NQkH0SxQGCziGKRYIcmsd9rkk0Cm0MUCwV2vSbZILARWkCTLCRWaxL7PFEsEtgxAhujxVJfWKlJ7NNe36BffH3BdxYIbBRBsUhgszTJIoEdQ6zSJPb/RPFmgR0jsGMENlOTvFlgxwhWaBIbJ7BjBHaMwI4R2DECm6tJ3iiwYwQ2lyjeKLC5muSNAptLFG8U2DECO0ZgxwjsGIEdI7BjBDaTKN4ssGMEK4jCxglsHlEsENgxAjtGYLOIYpHAjiFWahL7PFEsFNgxxGpNYv8misXEDk1ifyaKDcQuTWK/EsUmX9jlxfd+8fX1Dfsgio3Ebk1iIIrNxFWa5ESiuIi4UpOcRBQXEldrkqcTxQBiiiZ5GlEMIqZpkicQxTBisia5E1EMJqZrkulEcQPibppkElHchLirJtlJFE0iipsST9AkP4miSd5NFPYgTWJmZmZmZmZmZmZmZmZmZmZmZmZmZmZmZmZmdo0fz9pytFbZvJgAAAAASUVORK5CYII=";

    return {
        image: exampleImage,
    };
};
