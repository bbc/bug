import BugDetailsCard from "@core/BugDetailsCard";
import BugLoading from "@core/BugLoading";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { useApiPoller } from "@hooks/ApiPoller";
import { usePanelToolbarEvent } from "@hooks/PanelToolbarEvent";
import { Alert, Box, InputAdornment, Switch } from "@mui/material";
import { useAlert } from "@utils/Snackbar";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import useDecoderDraft from "./useDecoderDraft";

const optionalValue = (value) =>
    value && typeof value === "object" && !Array.isArray(value) ? (value.value ?? null) : undefined;

function OutputSelect({ label, value, options = [], disabled, onChange, currentLabel }) {
    const selected = value ?? "";
    const display = currentLabel ?? (selected === "" ? "Unavailable" : String(selected));
    return (
        <BugSelect
            disabled={disabled || !options.some((option) => !option.disabled && option.id !== selected)}
            value={selected}
            options={
                options.some((option) => option.id === selected)
                    ? options
                    : [{ id: selected, label: display, disabled: true }, ...options]
            }
            onChange={(event) => onChange?.(event.target.value)}
            slotProps={{ select: { displayEmpty: true, inputProps: { "aria-label": label } } }}
        />
    );
}

function ProfileSelect({ label, profile, profiles, none, disabled, onChange }) {
    const inline = optionalValue(profile?.cpy);
    const options = Array.isArray(profiles)
        ? profiles
              .filter((entry) => typeof entry?.key === "string" && entry.key && entry.value)
              .map((entry) => ({ id: entry.key, label: entry.value.label || entry.key }))
        : [];
    if (none) options.unshift({ id: "", label: none.label, disabled: none.disabled });
    const id = profile?.id;
    const canEdit = profile === null ? !!none : typeof id === "string" && id !== "" && inline === null;
    return (
        <OutputSelect
            label={label}
            value={profile === null ? "" : id || undefined}
            options={canEdit ? options : []}
            currentLabel={
                inline?.label ||
                options.find((option) => option.id === id)?.label ||
                (id ? `Unavailable (${id})` : undefined)
            }
            disabled={disabled || !Array.isArray(profiles) || !canEdit}
            onChange={onChange}
        />
    );
}

function OutputText({ label, value, disabled, onChange, helperText, numeric = false }) {
    const [reset, setReset] = useState(0);
    // Let the draft API reject out-of-range values instead of clamping them on blur.
    return (
        <BugTextField
            key={reset}
            changeOnBlur
            disabled={disabled}
            value={String(value)}
            helperText={helperText}
            min={-Infinity}
            max={Infinity}
            onKeyDown={(event) => {
                if (event.key === "Enter") event.target.blur();
            }}
            onChange={async (event) => {
                const input = event.target.value;
                if (disabled || input === String(value)) return;
                const next = numeric && /^-?\d+$/.test(input) ? Number(input) : input;
                if (next === value || !(await onChange(next))) setReset((count) => count + 1);
            }}
            slotProps={{
                htmlInput: { "aria-label": label, inputMode: numeric ? "numeric" : undefined },
                input: numeric ? { endAdornment: <InputAdornment position="end">ms</InputAdornment> } : undefined,
            }}
        />
    );
}

const signalLossModes = [
    { id: "BLACK_FRAME", label: "Black Frame" },
    { id: "FREEZE_FRAME", label: "Freeze Frame" },
    { id: "COLOR_BAR", label: "Colour Bar" },
    { id: "SYNC_LOSS", label: "Sync Loss" },
    { id: "TEST_GENERATOR", label: "Test Generator" },
];
const referenceModes = [
    { id: "SOURCE", label: "Locked to Source" },
    { id: "GENLOCK", label: "Genlock" },
    { id: "VIDEOALIGNMENT", label: "Video Alignment" },
    { id: "VIDEOALIGNMENT_AND_GENLOCK", label: "Genlock and Video Alignment" },
    { id: "NONE", label: "None", disabled: true },
];

function referenceMode(lock) {
    const source = optionalValue(lock?.source);
    const genlock = optionalValue(lock?.genlock);
    const alignment = optionalValue(lock?.videoAlignment);
    if ([source, genlock, alignment].some((value) => value === undefined)) return undefined;
    if (alignment !== null) return genlock !== null ? "VIDEOALIGNMENT_AND_GENLOCK" : "VIDEOALIGNMENT";
    if (genlock !== null) return "GENLOCK";
    return source !== null ? "SOURCE" : "NONE";
}

export default function MpegDecoderOutput({ panelId, serviceId, onServiceNameChange }) {
    const panelConfig = useSelector((state) => state.panelConfig);
    const showAdvanced = panelConfig?.data?.showAdvanced;
    const sendAlert = useAlert();
    const pending = useDecoderDraft(panelId, serviceId);
    const [refresh, setRefresh] = useState(0);
    const output = useApiPoller({
        url: `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/output/${encodeURIComponent(serviceId)}`,
        interval: 10000,
        forceRefresh: refresh,
    });
    usePanelToolbarEvent("refresh", () => setRefresh((value) => value + 1));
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

    if (pending.status === "loading") return <BugLoading />;
    if (pending.status !== "success") {
        return <Alert severity="error">Pending decoder output is unavailable: {pending.error}</Alert>;
    }

    const data = { ...output.data, ...pending.data?.output?.values };
    const connector = data.video?.destination?.sdi;
    const disabled =
        panelConfig?.status !== "success" ||
        panelConfig.data?.protectedServices?.includes(serviceId) ||
        !connector ||
        pending.busy;
    const stage = async (field, value) => {
        try {
            await pending.stageOutput({ field, value });
            return true;
        } catch (error) {
            sendAlert(error.response?.data?.message || error.message || "Decoder output could not be updated", {
                variant: "error",
            });
            return false;
        }
    };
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
    const color = optionalValue(data.color);
    const testGenerator = optionalValue(data.testGenerator);
    const latency = optionalValue(data.additionalLatency);
    const reference = referenceMode(data.lock);
    const videoProfiles = Array.isArray(data.videoProfiles)
        ? data.videoProfiles.filter((entry) => entry?.value?.profileType === "DECODER")
        : undefined;
    const hasTestProfile =
        Array.isArray(data.testProfiles) &&
        data.testProfiles.some((entry) => entry?.key === testGenerator?.profile?.id && entry.value);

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
                                disabled={disabled}
                                checked={data.enabled}
                                onChange={(event) => stage("enabled", event.target.checked)}
                                slotProps={{ input: { "aria-label": "Enabled" } }}
                            />
                        ) : (
                            "Unavailable"
                        ),
                },
                {
                    name: "Label",
                    value:
                        typeof data.label === "string" ? (
                            <OutputText
                                label="Label"
                                disabled={disabled}
                                value={data.label}
                                onChange={(value) => stage("label", value)}
                            />
                        ) : (
                            "Unavailable"
                        ),
                },
                showAdvanced && { name: "Slot", value: <OutputSelect label="Slot" value={data.slot} /> },
                { name: "SDI Type", value: <OutputSelect label="SDI Type" value={sdiType} /> },
                showAdvanced && { name: "Connector", value: <OutputSelect label="Connector" value={port} /> },
                { type: "divider" },
                showAdvanced && {
                    name: "Video Profile",
                    value: (
                        <ProfileSelect
                            label="Video Profile"
                            profile={data.videoProfile ?? data.video?.profile}
                            profiles={videoProfiles}
                            disabled={disabled}
                            onChange={(value) => stage("videoProfile", value)}
                        />
                    ),
                },
                showAdvanced && {
                    name: "Colour Profile",
                    value: (
                        <ProfileSelect
                            label="Colour Profile"
                            profile={color === null ? null : color?.profile}
                            profiles={data.colorProfiles}
                            none={{ label: "No colour profile" }}
                            disabled={disabled}
                            onChange={(value) => stage("color", value)}
                        />
                    ),
                },
                showAdvanced && {
                    name: "Test Profile",
                    value: (
                        <ProfileSelect
                            label="Test Profile"
                            profile={testGenerator === null ? null : testGenerator?.profile}
                            profiles={data.testProfiles}
                            none={{
                                label: "No test generator profile",
                                disabled: data.signalLoss === "TEST_GENERATOR",
                            }}
                            disabled={disabled}
                            onChange={(value) => stage("testGenerator", value)}
                        />
                    ),
                },
                {
                    name: "Signal Loss",
                    value: (
                        <OutputSelect
                            label="Signal Loss"
                            value={data.signalLoss}
                            options={signalLossModes.map((option) => ({
                                ...option,
                                disabled: option.id === "TEST_GENERATOR" && !hasTestProfile,
                            }))}
                            disabled={disabled || typeof data.signalLoss !== "string"}
                            onChange={(value) => stage("signalLoss", value)}
                        />
                    ),
                },
                {
                    name: "Force Test",
                    value:
                        testGenerator === null || typeof testGenerator?.enable === "boolean" ? (
                            <Switch
                                disabled={disabled || !hasTestProfile}
                                checked={testGenerator?.enable === true}
                                onChange={(event) => stage("testGenerator", event.target.checked)}
                                slotProps={{ input: { "aria-label": "Override Output" } }}
                            />
                        ) : (
                            "Unavailable"
                        ),
                },
                { type: "divider" },
                {
                    name: "Reference Mode",
                    value: (
                        <OutputSelect
                            label="Reference Clock Mode"
                            value={reference}
                            options={referenceModes}
                            disabled={disabled || reference === undefined}
                            onChange={(value) => stage("lock", value)}
                        />
                    ),
                },
                (latency !== null || showAdvanced) && {
                    name: "Adjust Latency",
                    value:
                        latency === undefined ? (
                            "Unavailable"
                        ) : (
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                <Switch
                                    disabled={disabled}
                                    checked={latency !== null}
                                    onChange={(event) => stage("additionalLatency", event.target.checked ? 0 : null)}
                                    slotProps={{ input: { "aria-label": "Adjust Latency" } }}
                                />
                                {latency !== null && (
                                    <OutputText
                                        label="Latency adjustment value"
                                        disabled={disabled}
                                        value={latency}
                                        numeric
                                        helperText="-200 to 100 ms"
                                        onChange={(value) => stage("additionalLatency", value)}
                                    />
                                )}
                            </Box>
                        ),
                },
            ]}
        />
    );
}
