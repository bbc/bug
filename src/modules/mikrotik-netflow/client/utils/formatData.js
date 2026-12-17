export default (bytes = 0, rate = false, decimalPlaces = 1) => {
    if (Number.isNaN(bytes) || bytes === null) {
        bytes = 0;
    }

    if (bytes < 1e3) {
        return `${bytes} b${rate ? `/s` : ""}`;
    }

    if (bytes < 1e6) {
        return `${bytes / 1e3} Kb${rate ? `/s` : ""}`;
    }

    if (bytes < 1e9) {
        return `${(bytes / 1e6).toFixed(decimalPlaces)} Mb${rate ? `/s` : ""}`;
    }

    if (bytes < 1e12) {
        return `${(bytes / 1e9).toFixed(decimalPlaces)} Gb${rate ? `/s` : ""}`;
    }

    if (bytes < 1e15) {
        return `${(bytes / 1e12).toFixed(decimalPlaces)} Tb${rate ? `/s` : ""}`;
    }

    return "-";
};
