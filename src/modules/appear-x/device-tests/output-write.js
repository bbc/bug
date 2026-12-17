const { isDeepStrictEqual } = require("node:util");
const { buildOutputCases } = require("./output-write-cases");
const getConnectorIndex = require("../utils/connectorindex-get");
const updateOutputs = require("@utils/mpegencoderoutputs-update");
const isEditableOutput = require("@utils/mpegencoderoutput-editable");

function jsonEqual(left, right) {
    return isDeepStrictEqual(
        JSON.parse(JSON.stringify({ value: left })),
        JSON.parse(JSON.stringify({ value: right }))
    );
}

function controlledOutput(output) {
    const udp = output?.value?.transportSettings?.udp;
    const paths = udp?.output;
    const path = (value) => value && ({
        interfaceId: value.interfaceId,
        address: value.destination?.address,
        port: value.destination?.port,
        fecEnabled: value.fecEnabled,
        fec: value.fec,
    });
    return {
        label: output?.value?.label,
        enabled: output?.value?.enabled,
        source: output?.value?.outputSettings?.tsWhitelistMode?.dvbMode?.source?.multiplex?.[0]?.service?.source,
        dscp: udp?.settings?.dscp,
        ttl: udp?.settings?.ttl,
        rtp: udp?.settings?.rtp,
        single: path(paths?.single),
        cloned: paths?.cloned && { a: path(paths.cloned.a), b: path(paths.cloned.b) },
    };
}

module.exports = ({ deviceTest, selectedService, api, token, selection }) => {
    const plan = selection?.outputPlan || buildOutputCases(null, [], [], []);

    async function readBoard(path, method, params = {}) {
        let response;
        try {
            response = await api.post({ path, method, params });
        } catch (error) {
            throw new Error(`${method}: ${error.message.split(token).join("[redacted]")}`);
        }
        if (!Array.isArray(response?.data)) throw new Error(`${method} did not return an array.`);
        return response.data;
    }

    async function readOutputs() {
        const hex = plan.base.slot.toString(16);
        return readBoard(
            `board/${hex}/ui/firewall-gui/board/${hex}/api/jsonrpc`,
            "ipGateway:1.56/output/GetOutputs"
        );
    }

    async function temporaryOutput() {
        const matches = (await readOutputs()).filter((output) => output?.key === plan.base.key);
        if (matches.length > 1) throw new Error("The temporary output ID is not unique.");
        return matches[0];
    }

    async function checkAvailable(candidate) {
        const service = await selectedService();
        const connectorIndex = getConnectorIndex(service);
        if (connectorIndex === null || `${service.value.slot}:${connectorIndex}` !== plan.inputName) {
            throw new Error("The selected input changed; no output write was attempted.");
        }
        const inputs = await readBoard(`board/${selection.slot}/api/jsonrpc`, "board:4.0/services/GetInputServices", {
            query: { value: { servicePresence: "ALL" } },
        });
        const sources = inputs.find((input) => input?.value?.name === plan.inputName)?.value?.sources;
        if (!Array.isArray(sources) || sources.some((source) => typeof source?.key !== "string" || !source.key.trim())) {
            throw new Error("The input service is unavailable or invalid; no output write was attempted.");
        }
        const outputSources = sources.filter((source) =>
            typeof source.value?.nodeType === "string" &&
            source.value.nodeType.startsWith("Flow::FlowSource::ServiceSource::")
        );
        if (outputSources.length !== 1 || outputSources[0].key !== plan.sourceId) {
            throw new Error("The input service changed; no output write was attempted.");
        }
        const interfaces = (await Promise.all(plan.interfaceCards.map((slot) => {
            const hex = slot.toString(16);
            return readBoard(
                `board/${hex}/ui/firewall-gui/board/${hex}/api/jsonrpc`,
                "ipGateway:1.56/ipinterface/GetIpInterfaces"
            );
        }))).flat();
        const usedPaths = [plan.base, candidate].flatMap((output) => {
            const paths = output.value.transportSettings.udp.output;
            return paths.single ? [paths.single] : [paths.cloned.a, paths.cloned.b];
        });
        if (usedPaths.some((path) => !interfaces.some((item) => item?.key === path.interfaceId))) {
            throw new Error("An output interface is unavailable; no output write was attempted.");
        }
        if (await temporaryOutput()) throw new Error("The temporary output ID already exists; no write was attempted.");
    }

    async function restore(candidate) {
        const current = await temporaryOutput();
        if (!current) return;
        if (!jsonEqual(controlledOutput(current), controlledOutput(plan.base)) &&
            !jsonEqual(controlledOutput(current), controlledOutput(candidate))) {
            throw new Error("The temporary output changed unexpectedly; it was not removed.");
        }
        const output = { ...current, slot: plan.base.slot };
        if (!isEditableOutput(output)) throw new Error("The temporary output is no longer editable; it was not removed.");
        const deleted = await updateOutputs([], [output]);
        if (!deleted.includes(plan.base.key) || await temporaryOutput()) {
            throw new Error("Temporary output deletion was not confirmed.");
        }
    }

    if (selection && plan.base) {
        process.stderr.write(
            `Temporary output ${JSON.stringify(plan.base.key)} on slot ${plan.base.slot}; destination 127.0.0.1:6000.\n`
        );
    }
    for (const { name, reason, candidate } of plan.cases) {
        deviceTest(`${name}${reason ? ` (${reason})` : ""}`, async () => {
            await checkAvailable(candidate);
            let testError;
            let restoreError;
            try {
                await updateOutputs([structuredClone(plan.base)], []);
                let current = await temporaryOutput();
                expect(current).toBeDefined();
                expect(controlledOutput(current)).toEqual(controlledOutput(plan.base));
                if (!jsonEqual(candidate, plan.base)) {
                    await updateOutputs([structuredClone(candidate)], []);
                    current = await temporaryOutput();
                    expect(current).toBeDefined();
                    expect(controlledOutput(current)).toEqual(controlledOutput(candidate));
                }
            } catch (error) {
                testError = error;
            } finally {
                try {
                    await restore(candidate);
                } catch (error) {
                    restoreError = error;
                }
            }
            const redact = (error) => error.message.split(token).join("[redacted]");
            if (restoreError) {
                throw new Error(
                    `${testError ? `${name} failed: ${redact(testError)}. ` : ""}` +
                    `Could not confirm output removal: ${redact(restoreError)}. ` +
                    `Check output ${JSON.stringify(plan.base.key)} on slot ${plan.base.slot} and remove it manually.`
                );
            }
            if (testError) throw new Error(`${name} failed; temporary output removed: ${redact(testError)}`);
        }, 120000, !reason);
    }
};
