import BugDetailsCard from "@core/BugDetailsCard";
import BugDetailsCardAdd from "@core/BugDetailsCardAdd";
import BugLoading from "@core/BugLoading";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { useApiPoller } from "@hooks/ApiPoller";
import { usePanelToolbarEvent } from "@hooks/PanelToolbarEvent";
import { Alert, Box, Switch } from "@mui/material";
import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import AddDecoderInputDialog from "./AddDecoderInputDialog";
import DecoderDestinationField from "./DecoderDestinationField";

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
    const [creatingInput, setCreatingInput] = useState(false);
    usePanelToolbarEvent(`decoderInputCreating:${panelId}:${serviceId}`, () => setCreatingInput(true));
    usePanelToolbarEvent("refresh", () => setCreatingInput(false));

    return (
        <Box sx={{ position: "relative" }} aria-busy={creatingInput}>
            <fieldset disabled={creatingInput} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
                <DecoderInputContent panelId={panelId} serviceId={serviceId} creatingInput={creatingInput} />
            </fieldset>
            {creatingInput && (
                <Box
                    role="status"
                    aria-label="Creating IP input"
                    sx={{ position: "absolute", inset: 0, backgroundColor: "action.disabledBackground" }}
                >
                    <BugLoading height="100%" />
                </Box>
            )}
        </Box>
    );
}

function DecoderInputContent({ panelId, serviceId, creatingInput }) {
    const panelConfig = useSelector((state) => state.panelConfig);
    const showAdvanced = panelConfig?.data?.showAdvanced;
    const protectedService =
        panelConfig?.status !== "success" || panelConfig.data?.protectedServices?.includes(serviceId);
    const [refresh, setRefresh] = useState(0);
    const [staging, setStaging] = useState(false);
    const saving = staging || creatingInput;
    const [saveError, setSaveError] = useState(null);
    const [adding, setAdding] = useState(false);
    const [inputSettings, setInputSettings] = useState(null);
    const stageTimer = useRef(null);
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
    usePanelToolbarEvent("refresh", () => {
        clearTimeout(stageTimer.current);
        setInputSettings(null);
        setRefresh((value) => value + 1);
    });
    useEffect(() => {
        setInputSettings(null);
        return () => clearTimeout(stageTimer.current);
    }, []);

    const stageInput = async (selection) => {
        setStaging(true);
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
            setStaging(false);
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

    if (!draft?.inputId && !draft?.newInput && !draft?.updateInput && (draft?.sourceId || data?.state === "internal")) {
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
        const pendingSettings = draft?.newInput || draft?.updateInput;
        const initialInputSettings = pendingSettings
            ? { ...pendingSettings, paths: pendingSettings.paths.map((path) => ({ ...path })) }
            : {
                  label: external.label || "",
                  seamless: external.seamless,
                  inputBufferSize: external.inputBufferSize,
                  paths: external.paths.map(({ interfaceId, address, port, fec }) => ({
                      interfaceId: interfaceId || "",
                      address: address || "",
                      port,
                      fec,
                  })),
              };
        if (initialInputSettings.paths.length === 1) {
            const firstInterface = data.interfaces.find(
                (item) => item.id === initialInputSettings.paths[0].interfaceId
            );
            const preferredSecondName = { D1: "D2", D3: "D4" }[firstInterface?.name];
            const secondOptions = data.interfaces.filter(
                (item) => item.slot === firstInterface?.slot && ["D2", "D4"].includes(item.name)
            );
            const secondInterface = secondOptions.find((item) => item.name === preferredSecondName) || secondOptions[0];
            initialInputSettings.paths.push({
                interfaceId: secondInterface?.id || "",
                address: secondInterface?.address || "",
                port: 5000,
                fec: initialInputSettings.paths[0].fec,
            });
        }
        const settings = inputSettings || initialInputSettings;
        const updateSettings = (next, adjustBuffer = true) => {
            if (adjustBuffer) {
                const activePaths = next.seamless ? next.paths : next.paths.slice(0, 1);
                const fec = activePaths.some((path) => path.fec);
                const min = fec ? 300 : next.seamless ? 1 : 0;
                const max = fec || next.seamless ? 400 : 0;
                if (
                    String(next.inputBufferSize).trim() !== "" &&
                    (next.inputBufferSize < min || next.inputBufferSize > max)
                ) {
                    next.inputBufferSize = fec ? 300 : next.seamless ? 20 : 0;
                }
            }
            setInputSettings(next);
            clearTimeout(stageTimer.current);
            stageTimer.current = setTimeout(() => {
                const number = (value) => (String(value).trim() === "" ? null : Number(value));
                const settingsToSave = {
                    ...next,
                    inputBufferSize: number(next.inputBufferSize),
                    paths: (next.seamless ? next.paths : next.paths.slice(0, 1)).map((path) => ({
                        ...path,
                        port: number(path.port),
                    })),
                };
                stageInput(draft?.newInput ? { newInput: settingsToSave } : { updateInput: settingsToSave });
            }, 400);
        };
        const updatePath = (index, changes) => {
            const paths = settings.paths.map((path, pathIndex) =>
                pathIndex === index ? { ...path, ...changes } : path
            );
            if (index === 0 && changes.interfaceId && settings.seamless) {
                const selected = data.interfaces.find((item) => item.id === changes.interfaceId);
                const preferredName = { D1: "D2", D3: "D4" }[selected?.name];
                const availableSecondPaths = data.interfaces.filter(
                    (item) => item.slot === selected?.slot && ["D2", "D4"].includes(item.name)
                );
                if (!availableSecondPaths.some((item) => item.id === paths[1].interfaceId)) {
                    const second =
                        availableSecondPaths.find((item) => item.name === preferredName) || availableSecondPaths[0];
                    if (second) {
                        paths[1] = { ...paths[1], interfaceId: second.id, address: second.address };
                    }
                }
            }
            updateSettings({
                ...settings,
                paths,
            });
        };
        const settingsDisabled = protectedService || saving || !!draft?.inputId;
        const firstInterface = data.interfaces.find((item) => item.id === settings.paths[0]?.interfaceId);
        const getSettingsInterfaces = (index) => {
            const allowedNames = index === 0 ? ["D1", "D3"] : ["D2", "D4"];
            return data.interfaces.filter((item) => {
                if (!allowedNames.includes(item.name)) return false;
                if (!draft?.newInput && item.slot !== external.slot) return false;
                if (index === 1 && settings.seamless) return item.slot === firstInterface?.slot;
                if (index === 0 && settings.seamless) {
                    return data.interfaces.some(
                        (candidate) => candidate.slot === item.slot && ["D2", "D4"].includes(candidate.name)
                    );
                }
                return true;
            });
        };
        const items = [
            {
                name: "Label",
                value: (
                    <BugTextField
                        disabled={settingsDisabled}
                        value={settings.label ?? ""}
                        changeOnBlur
                        onChange={(event) => updateSettings({ ...settings, label: event.target.value }, false)}
                    />
                ),
            },
            {
                name: "Selected Service",
                value: <ReadOnlyTextField label="Selected Service" value={external.sourceName} />,
            },
            {
                name: "Input Buffer Size",
                value: (
                    <BugTextField
                        disabled={settingsDisabled}
                        type="number"
                        value={settings.inputBufferSize ?? ""}
                        changeOnBlur
                        onChange={(event) =>
                            updateSettings({ ...settings, inputBufferSize: event.target.value }, false)
                        }
                    />
                ),
            },
            {
                name: "Seamless Input",
                value: (
                    <Switch
                        disabled={settingsDisabled}
                        checked={settings.seamless}
                        onChange={(event) => {
                            const seamless = event.target.checked;
                            const paths = seamless
                                ? settings.paths.map((path, index) =>
                                      index === 1 ? { ...path, port: settings.paths[0].port } : path
                                  )
                                : settings.paths;
                            updateSettings({ ...settings, seamless, paths });
                        }}
                    />
                ),
            },
            {
                name: "FEC",
                value: (
                    <Switch
                        disabled={settingsDisabled}
                        checked={settings.paths[0]?.fec === true}
                        onChange={(event) =>
                            updateSettings({
                                ...settings,
                                paths: settings.paths.map((path) => ({ ...path, fec: event.target.checked })),
                            })
                        }
                    />
                ),
            },
        ];
        const pathWarnings = [];
        external.paths.forEach((path, index) => {
            const suffix = String.fromCharCode(97 + index);
            const pathName = `Input Path ${suffix.toUpperCase()}`;
            if (showAdvanced && !path.interfaceName) pathWarnings.push(`${pathName}: Interface name is unavailable.`);
            if (path.fec === null) pathWarnings.push(`${pathName}: FEC status is unavailable.`);
        });
        settings.paths.forEach((path, index) => {
            const suffix = String.fromCharCode(97 + index);
            if (settings.seamless || index === 0) {
                items.push({ type: "divider" });
                const settingsInterfaces = getSettingsInterfaces(index);
                if (
                    showAdvanced &&
                    (settingsInterfaces.length !== 1 || settingsInterfaces[0].id !== path.interfaceId)
                ) {
                    items.push({
                        name: `Interface ${suffix}`,
                        value: (
                            <BugSelect
                                disabled={settingsDisabled}
                                value={
                                    settingsInterfaces.some((item) => item.id === path.interfaceId)
                                        ? path.interfaceId
                                        : ""
                                }
                                options={settingsInterfaces.map((item) => ({
                                    id: item.id,
                                    label: `${item.name || item.id} (${item.address})`,
                                }))}
                                onChange={(event) => {
                                    const selected = settingsInterfaces.find((item) => item.id === event.target.value);
                                    updatePath(index, {
                                        interfaceId: selected?.id || "",
                                        address: selected?.address || "",
                                    });
                                }}
                            />
                        ),
                    });
                }
                items.push(
                    {
                        name: `Address ${suffix}`,
                        value: (
                            <DecoderDestinationField
                                disabled={settingsDisabled}
                                value={path.address ?? ""}
                                changeOnBlur
                                pathName={suffix.toUpperCase()}
                                interfaceAddress={data.interfaces.find((item) => item.id === path.interfaceId)?.address}
                                onChange={(address) => updatePath(index, { address })}
                            />
                        ),
                    },
                    {
                        name: `Port ${suffix}`,
                        value: (
                            <BugTextField
                                disabled={settingsDisabled}
                                type="number"
                                value={path.port ?? ""}
                                changeOnBlur
                                onChange={(event) => updatePath(index, { port: event.target.value })}
                            />
                        ),
                    }
                );
            }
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
                        staleSource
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
