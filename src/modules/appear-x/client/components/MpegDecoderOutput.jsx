import BugDetailsCard from "@core/BugDetailsCard";
import BugLoading from "@core/BugLoading";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { useApiPoller } from "@hooks/ApiPoller";
import { Alert, Box, Switch } from "@mui/material";
import { useEffect } from "react";
import { useSelector } from "react-redux";

const optionalValue = (value) =>
    value && typeof value === "object" && !Array.isArray(value) ? (value.value ?? null) : undefined;

const displayValue = (value) => (value === undefined || value === null || value === "" ? "Unavailable" : String(value));

function ReadOnlySelect({ label, value }) {
    const displayed = displayValue(value);
    return (
        <BugSelect
            disabled
            value={displayed}
            options={[{ id: displayed, label: displayed }]}
            slotProps={{ select: { inputProps: { "aria-label": label } } }}
        />
    );
}

function profileLabel(profile, profiles) {
    if (!profile || typeof profile.id !== "string" || !profile.id) return "Unavailable";
    const inline = optionalValue(profile.cpy);
    return (
        inline?.label ||
        (Array.isArray(profiles) && profiles.find((item) => item?.key === profile.id)?.value?.label) ||
        `Unavailable (${profile.id})`
    );
}

function referenceMode(lock) {
    if (!lock) return "Unavailable";
    const source = optionalValue(lock.source);
    const genlock = optionalValue(lock.genlock);
    const alignment = optionalValue(lock.videoAlignment);
    if ([source, genlock, alignment].some((value) => value === undefined)) return "Unavailable";
    if (alignment !== null) return genlock !== null ? "Genlock and Video Alignment" : "Video Alignment";
    if (genlock !== null) return "Genlock";
    return source !== null ? "Locked to Source" : "None";
}

export default function MpegDecoderOutput({ panelId, serviceId, onServiceNameChange }) {
    const showAdvanced = useSelector((state) => state.panelConfig?.data?.showAdvanced);
    const output = useApiPoller({
        url: `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/output/${encodeURIComponent(serviceId)}`,
        interval: 10000,
    });
    const name =
        output.status === "success"
            ? output.data?.label || "Decoder output"
            : output.status === "failure"
              ? "Unavailable"
              : null;

    useEffect(() => {
        onServiceNameChange({ panelId, serviceId, name });
    }, [panelId, serviceId, name, onServiceNameChange]);

    if (output.status === "idle" || output.status === "loading") return <BugLoading />;
    if (output.status !== "success") {
        return <Alert severity="error">Decoder output is unavailable: {output.error}</Alert>;
    }

    const data = output.data;
    const connector = data.video?.destination?.sdi;
    const connectorMatch =
        typeof connector?.connectors === "string" && /^SDI_([0-9]+)([A-D])([A-D])?$/.exec(connector.connectors);
    const port = connectorMatch
        ? `${connectorMatch[1]}${connectorMatch[2]}${connectorMatch[3] ? `/${connectorMatch[3]}` : ""}`
        : connector?.connectors;
    const sdiType =
        {
            SDI_3G: "3G",
            SDI_12G: "12G",
            SDI_4X3G_QUANT: "Quad Link",
            SDI_4X3G_SQUARE: "Square Division",
            SDI_4X3G_INTERL: "Two-sample Interleaved",
        }[connector?.sdiType] || connector?.sdiType;
    const signalLoss =
        {
            BLACK_FRAME: "Black Frame",
            FREEZE_FRAME: "Freeze Frame",
            COLOR_BAR: "Colour Bar",
            SYNC_LOSS: "Sync Loss",
            TEST_GENERATOR: "Test Generator",
        }[data.signalLoss] || data.signalLoss;
    const color = optionalValue(data.color);
    const testGenerator = optionalValue(data.testGenerator);
    const latency = optionalValue(data.additionalLatency);

    return (
        <BugDetailsCard
            title="Output"
            width="11rem"
            items={[
                {
                    name: "Enabled",
                    value:
                        typeof data.enabled === "boolean" ? (
                            <Switch
                                disabled
                                checked={data.enabled}
                                slotProps={{ input: { "aria-label": "Enabled" } }}
                            />
                        ) : (
                            "Unavailable"
                        ),
                },
                {
                    name: "Label",
                    value: (
                        <BugTextField
                            disabled
                            value={displayValue(data.label)}
                            slotProps={{ htmlInput: { "aria-label": "Label" } }}
                        />
                    ),
                },
                showAdvanced && { name: "Slot", value: <ReadOnlySelect label="Slot" value={data.slot} /> },
                { name: "SDI Type", value: <ReadOnlySelect label="SDI Type" value={sdiType} /> },
                showAdvanced && { name: "Connector", value: <ReadOnlySelect label="Connector" value={port} /> },
                { type: "divider" },
                showAdvanced && {
                    name: "Video Profile",
                    value: (
                        <ReadOnlySelect
                            label="Video Profile"
                            value={profileLabel(data.video?.profile, data.videoProfiles)}
                        />
                    ),
                },
                showAdvanced && {
                    name: "Colour Profile",
                    value: (
                        <ReadOnlySelect
                            label="Colour Profile"
                            value={
                                color === null ? "No colour profile" : profileLabel(color?.profile, data.colorProfiles)
                            }
                        />
                    ),
                },
                showAdvanced && {
                    name: "Test Profile",
                    value: (
                        <ReadOnlySelect
                            label="Test Profile"
                            value={
                                testGenerator === null
                                    ? "No test generator profile"
                                    : profileLabel(testGenerator?.profile, data.testProfiles)
                            }
                        />
                    ),
                },
                { name: "Signal Loss", value: <ReadOnlySelect label="Signal Loss" value={signalLoss} /> },
                {
                    name: "Override Output",
                    value:
                        testGenerator === null || typeof testGenerator?.enable === "boolean" ? (
                            <Switch
                                disabled
                                checked={testGenerator?.enable === true}
                                slotProps={{ input: { "aria-label": "Override Output" } }}
                            />
                        ) : (
                            "Unavailable"
                        ),
                },
                { type: "divider" },
                {
                    name: "Reference Mode",
                    value: <ReadOnlySelect label="Reference Clock Mode" value={referenceMode(data.lock)} />,
                },
                (latency !== null || showAdvanced) && {
                    name: "Adjust Latency",
                    value:
                        latency === undefined ? (
                            "Unavailable"
                        ) : (
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                <Switch
                                    disabled
                                    checked={latency !== null}
                                    slotProps={{ input: { "aria-label": "Adjust Latency" } }}
                                />
                                {latency !== null && (
                                    <BugTextField
                                        disabled
                                        value={`${latency} ms`}
                                        slotProps={{ htmlInput: { "aria-label": "Latency adjustment value" } }}
                                    />
                                )}
                            </Box>
                        ),
                },
            ]}
        />
    );
}
