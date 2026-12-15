jest.mock("@core/logger", () => () => ({ warning: jest.fn() }));

const isEditableOutput = require("./mpegencoderoutput-editable");

const makePath = (fec = { value: null }, fecEnabled = false) => ({
    interfaceId: "interface-1",
    destination: { address: "239.1.1.1", port: 5000 },
    fec,
    fecEnabled,
});

const makeOutput = (paths = [makePath()]) => ({
    value: {
        outputSettings: {
            tsWhitelistMode: {
                dvbMode: {
                    source: {
                        multiplex: [{ service: { source: "input-1" } }],
                    },
                },
            },
        },
        transportSettings: {
            udp: {
                settings: { rtp: true },
                output: paths.length === 1
                    ? { single: paths[0] }
                    : { cloned: { a: paths[0], b: paths[1] } },
            },
        },
    },
});

describe("mpegencoderoutput-editable", () => {
    test("allows a supported single UDP output and cloned outputs with matching FEC", () => {
        expect(isEditableOutput(makeOutput())).toBe(true);

        const fec = { value: { mode: "A", rows: 4, columns: 4 } };
        expect(isEditableOutput(makeOutput([makePath(fec, true), makePath(fec, true)]))).toBe(true);
    });

    test.each([
        ["missing value", {}],
        ["multiple mapping modes", {
            ...makeOutput(),
            value: {
                ...makeOutput().value,
                outputSettings: {
                    ...makeOutput().value.outputSettings,
                    rawMode: { source: "input-1" },
                },
            },
        }],
        ["missing FEC configuration", makeOutput([{
            interfaceId: "interface-1",
            destination: { address: "239.1.1.1", port: 5000 },
        }])],
        ["unsupported FEC dimensions", makeOutput([
            makePath({ value: { mode: "A", rows: 3, columns: 4 } }, true),
        ])],
        ["mismatched cloned FEC", makeOutput([
            makePath({ value: null }, false),
            makePath({ value: { mode: "A", rows: 4, columns: 4 } }, true),
        ])],
        ["multiple redundant sources", {
            ...makeOutput(),
            value: {
                ...makeOutput().value,
                outputSettings: {
                    tsWhitelistMode: {
                        dvbMode: {
                            source: {
                                multiplex: [{
                                    service: {
                                        source: "input-1",
                                        inputRedundancy: { mode: "Active", backups: ["input-2"] },
                                    },
                                }],
                            },
                        },
                    },
                },
            },
        }],
    ])("rejects %s", (_description, output) => {
        expect(isEditableOutput(output)).toBe(false);
    });
});
