import BugDetailsCard from "@core/BugDetailsCard";
import BugDetailsCardAdd from "@core/BugDetailsCardAdd";
import BugLoading from "@core/BugLoading";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { useApiPoller } from "@hooks/ApiPoller";
import { usePanelToolbarEvent } from "@hooks/PanelToolbarEvent";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Switch } from "@mui/material";
import axios from "axios";
import { useState } from "react";
import { useSelector } from "react-redux";
import AddDecoderInputDialog from "./AddDecoderInputDialog";

const displayValue = (value) => (value === undefined || value === null || value === "" ? "Unavailable" : String(value));

function ReadOnlyTextField({ label, value }) {
    return <BugTextField disabled value={displayValue(value)} slotProps={{ htmlInput: { "aria-label": label } }} />;
}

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

function ReadOnlySwitch({ label, value }) {
    if (typeof value !== "boolean") {
        return <ReadOnlyTextField label={label} value="Unavailable" />;
    }

    return <Switch disabled checked={value} slotProps={{ input: { "aria-label": label } }} />;
}

const getSourceItems = (sources) => {
    if (!Array.isArray(sources) || sources.length === 0) {
        return [{ name: "Source", value: <ReadOnlyTextField label="Source" value="Unavailable" /> }];
    }

    return sources.map((source, index) => {
        const label = `Source ${index + 1}`;
        const name = source.name || "Source unavailable";
        const state = source.state && !["external", "internal"].includes(source.state) ? ` (${source.state})` : "";
        return {
            name: label,
            value: <ReadOnlyTextField label={label} value={`${name}${state}`} />,
        };
    });
};

export default function MpegDecoderInput({ panelId, serviceId }) {
    const panelConfig = useSelector((state) => state.panelConfig);
    const showAdvanced = panelConfig?.data?.showAdvanced;
    const protectedService =
        panelConfig?.status !== "success" || panelConfig.data?.protectedServices?.includes(serviceId);
    const [refresh, setRefresh] = useState(0);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);
    const [adding, setAdding] = useState(false);
    const [confirmRemoval, setConfirmRemoval] = useState(false);
    const [tab, setTab] = useState("existing");
    const input = useApiPoller({
        url: `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/input/${encodeURIComponent(serviceId)}`,
        interval: 10000,
        forceRefresh: refresh,
    });
    const pending = useApiPoller({
        url: `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/input/${encodeURIComponent(serviceId)}/draft`,
        interval: 1000,
        forceRefresh: refresh,
    });
    usePanelToolbarEvent("refresh", () => setRefresh((value) => value + 1));

    const stageSource = async (sourceId) => {
        setSaving(true);
        setSaveError(null);
        try {
            const response = await axios.post(
                `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/input/${encodeURIComponent(serviceId)}/draft`,
                { sourceId }
            );
            if (response.data?.status !== "success") {
                throw new Error(response.data?.message || "Pending changes could not be saved");
            }
            setAdding(false);
            return true;
        } catch (error) {
            setSaveError(error.response?.data?.message || error.message || "Failed to stage decoder input");
            return false;
        } finally {
            setRefresh((value) => value + 1);
            setSaving(false);
        }
    };

    if (["idle", "loading"].includes(input.status) || ["idle", "loading"].includes(pending.status))
        return <BugLoading />;
    if (input.status !== "success") {
        return <Alert severity="error">Decoder input is unavailable: {input.error}</Alert>;
    }
    if (pending.status !== "success") {
        return <Alert severity="error">Pending decoder changes are unavailable: {pending.error}</Alert>;
    }

    const data = input.data;
    const draft = pending.data;
    if (
        draft &&
        (!["empty", "internal", "external"].includes(data?.state) || (data.sourceId ?? null) !== draft.expectedSourceId)
    ) {
        return <Alert severity="warning">The decoder input has changed. Cancel pending changes and refresh.</Alert>;
    }
    if ((draft && draft.sourceId === null) || (!draft && data?.state === "empty")) {
        return (
            <>
                <Alert severity="warning">
                    {draft
                        ? "Select a replacement input before saving. No device changes have been applied."
                        : "No decoder source is configured. The device may still be using its previous source."}
                </Alert>
                {saveError && <Alert severity="error">{saveError}</Alert>}
                {protectedService ? (
                    <Alert severity="info">This decoder is protected or protection status is unavailable.</Alert>
                ) : (
                    !saving && <BugDetailsCardAdd onAdd={() => setAdding(true)} />
                )}
                <AddDecoderInputDialog
                    open={adding}
                    onClose={() => setAdding(false)}
                    onAdd={stageSource}
                    saving={saving}
                    saveError={saveError}
                    internalSources={data.internalSources}
                    externalSources={data.externalSources}
                    tab={tab}
                    setTab={setTab}
                />
            </>
        );
    }

    if (!draft?.inputId && (draft?.sourceId || data?.state === "internal")) {
        return (
            <>
                {saveError && <Alert severity="error">{saveError}</Alert>}
                <BugDetailsCard
                    title="Internal Encoder Input"
                    closable={!protectedService && !saving}
                    onClose={() => stageSource(null)}
                    items={[
                        {
                            name: "Source",
                            value: (
                                <ReadOnlyTextField
                                    label="Source"
                                    value={draft?.sourceName || data.sourceLabel || data.sourceName}
                                />
                            ),
                        },
                    ]}
                    footerAlert={
                        protectedService
                            ? {
                                  severity: "warning",
                                  message: "This decoder is protected or protection status is unavailable.",
                              }
                            : undefined
                    }
                />
            </>
        );
    }

    const external = draft?.inputId
        ? data.externalSources.find((source) => source.id === draft.inputId)
        : data?.state === "external"
          ? data
          : null;
    if (draft?.inputId && !external) {
        return (
            <BugDetailsCard
                title="External IP Input"
                closable={!protectedService && !saving}
                onClose={() => stageSource(null)}
                footerAlert={{
                    severity: "warning",
                    message: "The selected input is unavailable. Remove it and select another.",
                }}
                items={[]}
            />
        );
    }
    if (external) {
        const staleSource = draft?.inputId && (!external.selectable || external.sourceId !== draft.sourceId);
        const items = [
            { name: "Label", value: <ReadOnlyTextField label="Label" value={external.label} /> },
            {
                name: "Selected Service",
                value: <ReadOnlyTextField label="Selected Service" value={external.sourceName} />,
            },
            {
                name: "Input Buffer Size",
                value: (
                    <ReadOnlyTextField
                        label="Input Buffer Size"
                        value={external.inputBufferSize === null ? null : `${external.inputBufferSize} ms`}
                    />
                ),
            },
            {
                name: "Seamless Input",
                value: <ReadOnlySwitch label="Seamless Input" value={external.seamless} />,
            },
        ];

        return (
            <>
                {saveError && <Alert severity="error">{saveError}</Alert>}
                <BugDetailsCard
                    title="External IP Input"
                    closable={!protectedService && !saving}
                    onClose={() => {
                        if (!draft && data.state === "external") setConfirmRemoval(true);
                        else stageSource(null);
                    }}
                    items={items}
                    footerAlert={
                        staleSource
                            ? {
                                  severity: "warning",
                                  message: "The selected input or source changed. Remove it and select another.",
                              }
                            : external.inputBufferSize === null
                              ? { severity: "warning", message: "Input buffer size is unavailable." }
                              : undefined
                    }
                />
                <Dialog open={confirmRemoval} onClose={() => setConfirmRemoval(false)}>
                    <DialogTitle>Remove external IP input?</DialogTitle>
                    <DialogContent>Save will be disabled until a replacement is selected.</DialogContent>
                    <DialogActions>
                        <Button onClick={() => setConfirmRemoval(false)}>Cancel</Button>
                        <Button
                            onClick={() => {
                                setConfirmRemoval(false);
                                stageSource(null);
                            }}
                        >
                            Remove
                        </Button>
                    </DialogActions>
                </Dialog>
                {external.paths.map((path, index) => {
                    const pathName = `Input Path ${String.fromCharCode(65 + index)}`;
                    const warnings = [];
                    if (showAdvanced && !path.interfaceName) warnings.push("Interface name is unavailable.");
                    if (path.fec === null) warnings.push("FEC status is unavailable.");
                    return (
                        <BugDetailsCard
                            key={pathName}
                            title={pathName}
                            items={[
                                showAdvanced && {
                                    name: "Interface",
                                    value: (
                                        <ReadOnlySelect label={`${pathName} Interface`} value={path.interfaceName} />
                                    ),
                                },
                                {
                                    name: "Destination",
                                    value: <ReadOnlyTextField label={`${pathName} Destination`} value={path.address} />,
                                },
                                {
                                    name: "Port",
                                    value: <ReadOnlyTextField label={`${pathName} Port`} value={path.port} />,
                                },
                                {
                                    name: "FEC",
                                    value: <ReadOnlySwitch label={`${pathName} FEC`} value={path.fec} />,
                                },
                            ]}
                            footerAlert={
                                warnings.length > 0 ? { severity: "warning", message: warnings.join(" ") } : undefined
                            }
                        />
                    );
                })}
            </>
        );
    }

    return (
        <BugDetailsCard
            title="Input"
            items={[
                data?.sourceName && {
                    name: "Selected Service",
                    value: <ReadOnlyTextField label="Selected Service" value={data.sourceName} />,
                },
                Array.isArray(data?.sourceTypes) && {
                    name: "Source Types",
                    value: <ReadOnlyTextField label="Source Types" value={data.sourceTypes.join(", ")} />,
                },
                ...getSourceItems(data?.sources),
                data?.inputLabel && {
                    name: "Input Label",
                    value: <ReadOnlyTextField label="Input Label" value={data.inputLabel} />,
                },
                data?.transport && {
                    name: "Transport",
                    value: <ReadOnlySelect label="Transport" value={data.transport} />,
                },
            ]}
            footerAlert={{
                severity: "warning",
                message: data?.message || "Input configuration is unavailable. Manage it in the Appear UI.",
            }}
        />
    );
}
