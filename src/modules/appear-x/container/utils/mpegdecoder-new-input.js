"use strict";

const { isIPv4 } = require("node:net");

const validateNewInput = (input, interfaces) => {
    if (!input || typeof input !== "object" || typeof input.label !== "string" || !input.label.trim()) {
        throw new Error("Enter an IP input label");
    }
    if (typeof input.seamless !== "boolean" || !Array.isArray(input.paths) ||
        input.paths.length !== (input.seamless ? 2 : 1)) {
        throw new Error("Invalid IP input paths");
    }
    if (!Array.isArray(interfaces)) throw new Error("IP interface data is unavailable");
    const paths = input.paths.map((path, index) => {
        const matches = interfaces.filter((ipInterface) => ipInterface.id === path?.interfaceId);
        if (matches.length !== 1) throw new Error("The selected IP interface is unavailable or ambiguous");
        const allowedNames = index === 0 ? ["D1", "D3"] : ["D2", "D4"];
        if (matches[0].enabled !== true || !allowedNames.includes(matches[0].name)) {
            throw new Error(`Input path ${index === 0 ? "A" : "B"} must use an enabled ${allowedNames.join(" or ")} interface`);
        }
        if (!isIPv4(path.address || "") || path.address === "0.0.0.0" || path.address === "255.255.255.255") {
            throw new Error("Enter a valid destination IPv4 address");
        }
        if (!Number.isInteger(path.port) || path.port < 1 || path.port > 65535) {
            throw new Error("Enter a UDP port between 1 and 65535");
        }
        if (typeof path.fec !== "boolean") throw new Error("Invalid FEC setting");
        return { interfaceId: path.interfaceId, address: path.address, port: path.port, fec: path.fec, slot: matches[0].slot };
    });
    if (paths.some((path) => !Number.isInteger(path.slot) || path.slot !== paths[0].slot)) {
        throw new Error("Input paths must use interfaces on the same IP input card");
    }
    if (input.seamless && paths[0].interfaceId === paths[1].interfaceId) {
        throw new Error("Seamless paths must use different interfaces");
    }
    const fec = paths.some((path) => path.fec);
    const minBuffer = fec ? 300 : input.seamless ? 1 : 0;
    const maxBuffer = fec || input.seamless ? 400 : 0;
    if (!Number.isInteger(input.inputBufferSize) || input.inputBufferSize < minBuffer || input.inputBufferSize > maxBuffer) {
        throw new Error(`Input buffer size must be between ${minBuffer} and ${maxBuffer} ms`);
    }
    return {
        label: input.label.trim(),
        seamless: input.seamless,
        inputBufferSize: input.inputBufferSize,
        slot: paths[0].slot,
        paths: paths.map(({ slot, ...path }) => path),
    };
};

const toDeviceInput = (input) => {
    const paths = input.paths.map((path) => ({
        interfaceId: path.interfaceId,
        destination: { address: path.address, port: path.port },
        fec: path.fec,
        rtp: true,
        sources: [],
    }));
    return {
        label: input.label,
        enabled: true,
        transportSettings: {
            udp: {
                input: input.seamless
                    ? { seamless: { a: paths[0], b: paths[1], preferred: "FLOATING", identical: true, optimizeLatency: false } }
                    : { single: paths[0] },
                inputBufferSize: input.inputBufferSize,
                trafficPolicing: { enabled: false, maxBitrate: 54000 },
                rtpExcessiveLossThreshold: 100,
                alarmWhenScrambled: false,
            },
        },
        analyzeMode: { value: { dvbMode: { dejitter: { value: { settings: { pcr: { preferredPcrPid: {} } }, bufferSize: 150 } } } } },
        additionalFeatures: {},
    };
};

const updateDeviceInput = (currentValue, input) => {
    const value = structuredClone(currentValue);
    const udp = value.transportSettings.udp;
    const currentInput = udp.input;
    const currentPaths = currentInput.single
        ? [currentInput.single]
        : currentInput.seamless
          ? [currentInput.seamless.a, currentInput.seamless.b]
          : [];
    const paths = input.paths.map((path, index) => {
        const currentPath = currentPaths[index];
        const fields = {
            interfaceId: path.interfaceId,
            destination: {
                ...currentPath?.destination,
                address: path.address,
                port: path.port,
            },
            fec: path.fec,
        };
        return currentPath
            ? { ...currentPath, ...fields }
            : { ...fields, rtp: true, sources: [] };
    });

    udp.input = input.seamless
        ? {
              seamless: {
                  ...(currentInput.seamless || {}),
                  a: paths[0],
                  b: paths[1],
                  preferred: currentInput.seamless?.preferred ?? "FLOATING",
                  identical: currentInput.seamless?.identical ?? true,
                  optimizeLatency: currentInput.seamless?.optimizeLatency ?? false,
              },
          }
        : { single: paths[0] };
    udp.inputBufferSize = input.inputBufferSize;
    value.label = input.label;
    return value;
};

module.exports = { validateNewInput, toDeviceInput, updateDeviceInput };
