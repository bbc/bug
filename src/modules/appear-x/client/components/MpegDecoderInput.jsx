import BugDetailsCard from "@core/BugDetailsCard";
import BugDetailsCardAdd from "@core/BugDetailsCardAdd";
import BugLoading from "@core/BugLoading";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { useApiPoller } from "@hooks/ApiPoller";
import { usePanelToolbarEvent } from "@hooks/PanelToolbarEvent";
import { Alert, Switch } from "@mui/material";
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
    const [tab, setTab] = useState("new");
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

    const stageInput = async (selection) => {
        setSaving(true);
        setSaveError(null);
        try {
            const response = await axios.post(
                `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/input/${encodeURIComponent(serviceId)}/draft`,
                selection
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
    if ((draft && draft.sourceId === null && !draft.newInput) || (!draft && data?.state === "empty")) {
        return (
            <>
                {saveError && <Alert severity="error">{saveError}</Alert>}
                {protectedService ? (
                    <Alert severity="info">This decoder is protected or protection status is unavailable.</Alert>
                ) : (
                    !saving && <BugDetailsCardAdd onAdd={() => setAdding(true)} label="Add Decoder Input" />
                )}
                <AddDecoderInputDialog
                    open={adding}
                    onClose={() => setAdding(false)}
                    onAdd={stageInput}
                    saving={saving}
                    saveError={saveError}
                    internalSources={data.internalSources}
                    externalSources={data.externalSources}
                    interfaces={data.interfaces}
                    showAdvanced={showAdvanced}
                    tab={tab}
                    setTab={setTab}
                />
            </>
        );
    }

    if (!draft?.inputId && !draft?.newInput && (draft?.sourceId || data?.state === "internal")) {
        return (
            <>
                {saveError && <Alert severity="error">{saveError}</Alert>}
                <BugDetailsCard
                    title="Internal Encoder Input"
                    closable={!protectedService && !saving}
                    onClose={() => stageInput({ sourceId: null })}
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

    const external = draft?.newInput
        ? {
              ...draft.newInput,
              sourceName: "Auto First Service",
              paths: draft.newInput.paths.map((path) => ({
                  ...path,
                  interfaceName: data.interfaces.find((item) => item.id === path.interfaceId)?.name,
              })),
          }
        : draft?.inputId
          ? data.externalSources.find((source) => source.id === draft.inputId)
          : data?.state === "external"
            ? data
            : null;
    if (draft?.inputId && !external) {
        return (
            <BugDetailsCard
                title="External IP Input"
                closable={!protectedService && !saving}
                onClose={() => stageInput({ sourceId: null })}
                headerAlerts={[
                    {
                        severity: "warning",
                        message: "The selected input is unavailable. Remove it and select another.",
                    },
                ]}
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
        const pathWarnings = [];
        external.paths.forEach((path, index) => {
            const suffix = String.fromCharCode(97 + index);
            const pathName = `Input Path ${suffix.toUpperCase()}`;
            if (showAdvanced && !path.interfaceName) pathWarnings.push(`${pathName}: Interface name is unavailable.`);
            if (path.fec === null) pathWarnings.push(`${pathName}: FEC status is unavailable.`);
            items.push({ type: "divider" });
            if (showAdvanced) {
                items.push({
                    name: `Interface ${suffix}`,
                    value: <ReadOnlySelect label={`Interface ${suffix}`} value={path.interfaceName} />,
                });
            }
            items.push(
                {
                    name: `Destination ${suffix}`,
                    value: <ReadOnlyTextField label={`Destination ${suffix}`} value={path.address} />,
                },
                {
                    name: `Port ${suffix}`,
                    value: <ReadOnlyTextField label={`Port ${suffix}`} value={path.port} />,
                },
                {
                    name: `FEC ${suffix}`,
                    value: <ReadOnlySwitch label={`FEC ${suffix}`} value={path.fec} />,
                }
            );
        });

        return (
            <>
                {saveError && <Alert severity="error">{saveError}</Alert>}
                <BugDetailsCard
                    title="External IP Input"
                    closable={!protectedService && !saving}
                    onClose={() => stageInput({ sourceId: null })}
                    items={items}
                    headerAlerts={[
                        external.shared
                            ? {
                                  severity: "warning",
                                  message: "This IP input is shared with another service or output.",
                              }
                            : null,
                        draft?.newInput
                            ? { severity: "info", message: "This input will be created on Save." }
                            : staleSource
                              ? {
                                    severity: "warning",
                                    message: "The selected input or source changed. Remove it and select another.",
                                }
                              : external.inputBufferSize === null
                                ? { severity: "warning", message: "Input buffer size is unavailable." }
                                : null,
                        pathWarnings.length > 0 ? { severity: "warning", message: pathWarnings.join(" ") } : null,
                    ]}
                />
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
