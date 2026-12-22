const router = require("express").Router();
const asyncHandler = require("express-async-handler");
const { validateAddress } = require("@services/validate-address");
const validateAuth = require("@services/validate-auth");

router.post(
    "/address",
    asyncHandler(async (req, res) => {
        res.json({ status: "success", data: await validateAddress(req.body) });
    })
);

router.post(
    ["/username", "/password"],
    asyncHandler(async (req, res) => {
        res.json({ status: "success", data: await validateAuth(req.body) });
    })
);

module.exports = router;
