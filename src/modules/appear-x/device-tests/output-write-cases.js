const { randomUUID } = require("node:crypto");
const getConnectorIndex = require("../utils/connectorindex-get");

function buildOutputCases(service, inputs, cards, interfaces) {
    const connectorIndex = getConnectorIndex(service);
    const input = inputs.find((item) => item?.value?.name === `${service?.value?.slot}:${connectorIndex}`);
    const sources = input?.value?.sources;
    const outputSources = Array.isArray(sources) ? sources.filter((source) =>
        typeof source?.value?.nodeType === "string" &&
        source.value.nodeType.startsWith("Flow::FlowSource::ServiceSource::") &&
        typeof source.key === "string" && source.key.trim()
    ) : [];
    const outputCard = cards.find((card) =>
        card?.value?.features?.includes("ipoutput") && Number.isInteger(card.value.slot)
    );
    const availableInterfaces = [...new Map(interfaces
        .filter((item) => typeof item?.key === "string" && item.key && typeof item?.value?.name === "string")
        .map((item) => [item.key, { id: item.key, name: item.value.name }])).values()];
    const d1 = availableInterfaces.find((item) => item.name === "D1");
    const d2 = availableInterfaces.find((item) => item.name === "D2");
    let reason;
    if (!service) reason = "write tests not enabled";
    else if (connectorIndex === null || !Array.isArray(sources) ||
        sources.some((source) => typeof source?.key !== "string" || !source.key.trim()) ||
        outputSources.length !== 1) {
        reason = "exactly one input service source is required";
    } else if (!outputCard || !d1) {
        reason = "IP output card or D1 interface unavailable";
    }

    let base;
    if (!reason) {
        base = {
            slot: outputCard.value.slot,
            key: randomUUID(),
            value: {
                label: "BUG device test output",
                enabled: false,
                transportSettings: {
                    udp: {
                        settings: { dscp: 26, ttl: 64, rtp: true, ts: { value: { mpegPacketsPerFrame: 7 } }, l2tpv3: {}, vlanPriority: {} },
                        output: {
                            single: {
                                interfaceId: d1.id,
                                destination: { address: "127.0.0.1", port: 6000 },
                                sourceAddressEnabled: false,
                                sourceAddress: "",
                                sourcePortEnabled: false,
                                sourcePort: 0,
                                fecEnabled: false,
                                fec: {},
                            },
                        },
                    },
                },
                outputSettings: {
                    tsWhitelistMode: {
                        dvbMode: {
                            orgNetworkId: {},
                            settings: { tsId: 1, bitrate: {} },
                            source: {
                                multiplex: [{
                                    service: {
                                        source: outputSources[0].key,
                                        inputRedundancy: { mode: "Disabled", backups: [], preferredSource: {}, switchbackDelay: 10, hotStandby: {} },
                                        priority: 0,
                                        settings: {
                                            serviceId: {}, serviceName: {}, serviceType: {}, serviceProvider: {},
                                            componentLayout: { defaultAction: "PASSTHROUGH", layout: [] },
                                            pmtPid: {}, componentGeneration: [], descriptors: [], scramblingIndex: {},
                                        },
                                    },
                                }],
                            },
                        },
                    },
                },
                additionalFeatures: {},
            },
        };
    }
    const cases = [];
    function add(name, change, requiresClone = false) {
        const unavailable = reason || (requiresClone && !d2 ? "D2 interface unavailable" : undefined);
        const candidate = base && structuredClone(base);
        if (!unavailable) change(candidate);
        cases.push({ name, reason: unavailable, candidate });
    }
    function clone(output) {
        const udp = output.value.transportSettings.udp;
        const single = udp.output.single;
        udp.output = {
            cloned: {
                a: { ...structuredClone(single), interfaceId: d1.id },
                b: { ...structuredClone(single), interfaceId: d2.id, destination: { ...single.destination, port: single.destination.port + 10 } },
            },
        };
    }
    function fec(output, mode, columns, rows) {
        const udp = output.value.transportSettings.udp;
        udp.settings.rtp = true;
        for (const path of Object.values(udp.output.single ? udp.output : udp.output.cloned)) {
            path.fecEnabled = true;
            path.fec = { value: { mode, columns, rows } };
        }
    }

    add("add and remove output", () => {});
    for (const enabled of [false, true]) {
        add(`output ${enabled ? "enabled" : "disabled"}`, (output) => { output.value.enabled = enabled; });
    }
    add("output name", (output) => { output.value.label = "BUG device test renamed"; });
    for (const rtp of [false, true]) {
        add(`output type ${rtp ? "RTP" : "UDP"}`, (output) => { output.value.transportSettings.udp.settings.rtp = rtp; });
        add(`output cloned type ${rtp ? "RTP" : "UDP"}`, (output) => {
            clone(output);
            output.value.transportSettings.udp.settings.rtp = rtp;
        }, true);
    }
    for (const mode of ["A", "B"]) {
        for (const [columns, rows] of [[4, 4], [4, 20], [20, 4], [20, 5]]) {
            add(`output FEC ${mode} columns ${columns} rows ${rows}`, (output) => fec(output, mode, columns, rows));
        }
        add(`output cloned FEC ${mode}`, (output) => { clone(output); fec(output, mode, 20, 5); }, true);
    }
    for (const field of ["dscp", "ttl"]) {
        for (const value of [1, 255]) {
            add(`output ${field.toUpperCase()} ${value}`, (output) => { output.value.transportSettings.udp.settings[field] = value; });
        }
    }
    add("output single", () => {});
    add("output cloned", clone, true);
    add("output address 127.0.0.1", (output) => {
        output.value.transportSettings.udp.output.single.destination.address = "127.0.0.1";
    });
    for (const path of ["a", "b"]) {
        add(`output cloned path ${path.toUpperCase()} address 127.0.0.1`, (output) => {
            clone(output);
            output.value.transportSettings.udp.output.cloned[path].destination.address = "127.0.0.1";
        }, true);
    }
    const interfaceChoices = availableInterfaces.length ? availableInterfaces : [{ id: "", name: "unavailable" }];
    for (const item of interfaceChoices) {
        add(`output interface ${JSON.stringify(item.id)}`, (output) => {
            output.value.transportSettings.udp.output.single.interfaceId = item.id;
        }, false);
        for (const path of ["a", "b"]) {
            add(`output cloned path ${path.toUpperCase()} interface ${JSON.stringify(item.id)}`, (output) => {
                clone(output);
                output.value.transportSettings.udp.output.cloned[path].interfaceId = item.id;
            }, true);
        }
    }
    for (const port of [1024, 65531]) {
        add(`output port ${port}`, (output) => { output.value.transportSettings.udp.output.single.destination.port = port; });
        for (const path of ["a", "b"]) {
            add(`output cloned path ${path.toUpperCase()} port ${port}`, (output) => {
                clone(output);
                output.value.transportSettings.udp.output.cloned[path].destination.port = port;
            }, true);
        }
    }
    return {
        base, cases, inputName: input?.value?.name, sourceId: outputSources[0]?.key,
        interfaceCards: cards.map((card) => card.value?.slot).filter(Number.isInteger),
    };
}

module.exports = { buildOutputCases };
