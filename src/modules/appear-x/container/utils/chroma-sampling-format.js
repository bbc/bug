"use strict";

module.exports = (value) => {
    const sampling = typeof value === "string" ? value.split("_").pop() : null;
    return /^\d{3}$/.test(sampling || "") ? sampling.split("").join(":") : null;
};
