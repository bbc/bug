import BugDetailsCard from "@core/BugDetailsCard";
import BugDetailsCardAdd from "@core/BugDetailsCardAdd";
import BugLoading from "@core/BugLoading";
import BugSelect from "@core/BugSelect";
import { useApiPoller } from "@hooks/ApiPoller";
import { usePanelToolbarEvent } from "@hooks/PanelToolbarEvent";
import { Alert, Box, InputAdornment, Switch, TextField } from "@mui/material";
import { useAlert } from "@utils/Snackbar";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import audioModes from "../../container/utils/mpegdecoder-audio-modes.json";
import useDecoderDraft from "./useDecoderDraft";

const channelModes = {
    MONO: "Mono / 1 ch",
    DUALMONO: "Dual Mono / 2 ch",
    STEREO: "Stereo / 2 ch",
    SURROUND_31: "3.1 / 4 ch",
    SURROUND_51: "5.1 / 6 ch",
    SURROUND_71: "7.1 / 8 ch",
    SURROUND_514: "5.1.4 / 10 ch",
    SURROUND_714: "7.1.4 / 12 ch",
    SURROUND_916: "9.1.6 / 16 ch",
};
const optionalValue = (optional) =>
    optional && typeof optional === "object" && !Array.isArray(optional) ? (optional.value ?? null) : undefined;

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

function OptionalSetting({ value, label, field, onChange, readOnly, videoLatency, passthrough }) {
    const setting = optionalValue(value);
    if (setting === undefined) return "Unavailable";
    const disabled = readOnly || (field === "levelAdjustment" && passthrough) ||
        (field === "lipSyncAdjustment" && !["NORMAL", "LOW", "ULL"].includes(videoLatency));
    const levels = [-200, ...Array.from({ length: 41 }, (_, index) => index - 20)];
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Switch
                disabled={disabled}
                checked={setting !== null}
                onChange={(event) => onChange(field, event.target.checked ? 0 : null)}
                slotProps={{ input: { "aria-label": label } }}
            />
            {setting !== null && (field === "lipSyncAdjustment" ? (
                <LipSyncField value={setting} label={`${label} value`} disabled={disabled}
                    videoLatency={videoLatency} onChange={(next) => onChange(field, next)} />
            ) : (
                <BugSelect
                    disabled={disabled}
                    value={setting}
                    options={[
                        ...(!levels.includes(setting) ? [{ id: setting, label: `${setting} dB`, disabled: true }] : []),
                        ...levels.map((level) => ({ id: level, label: `${level} dB` })),
                    ]}
                    onChange={(event) => onChange(field, Number(event.target.value))}
                    slotProps={{ select: { inputProps: { "aria-label": `${label} value` } } }}
                />
            ))}
        </Box>
    );
}

function LipSyncField({ value, label, disabled, videoLatency, onChange }) {
    const [input, setInput] = useState(String(value));
    const [error, setError] = useState("");
    useEffect(() => {
        setInput(String(value));
        setError("");
    }, [value]);
    const min = videoLatency === "NORMAL" ? -150 : 0;
    return (
        <TextField
            fullWidth
            disabled={disabled}
            value={input}
            error={!!error}
            helperText={
                error || (["NORMAL", "LOW", "ULL"].includes(videoLatency) ? `${min} to 500 ms` : "Video latency unavailable")
            }
            onChange={(event) => setInput(event.target.value)}
            onBlur={async () => {
                if (!/^-?\d+$/.test(input) || Number(input) < min || Number(input) > 500) {
                    setError(`Enter ${min} to 500 ms`);
                    setInput(String(value));
                    return;
                }
                setError("");
                if (Number(input) !== value && !(await onChange(Number(input)))) setInput(String(value));
            }}
            slotProps={{
                htmlInput: { "aria-label": label, inputMode: "numeric" },
                input: { endAdornment: <InputAdornment position="end">ms</InputAdornment> },
            }}
            sx={{ "& .MuiInputBase-root": { borderRadius: 0 }, "& .MuiInputBase-input": { padding: "14px" } }}
        />
    );
}

function AudioComponent({ audio, index, showAdvanced, onRemove, onUpdate, readOnly, videoLatency }) {
    const component = audio?.main;
    if (!component) {
        return (
            <BugDetailsCard title={`Audio ${index + 1}`} items={[{ name: "Configuration", value: "Unavailable" }]} />
        );
    }

    const source = component.source?.ts;
    const embedded = component.destination?.embedded;
    const channelMode = optionalValue(embedded?.channelMode);
    const channels = embedded?.channels?.channels;
    const channelNumbers = Array.isArray(channels) ? channels.map((item) => item?.channel) : [];
    const consecutive = channelNumbers.every((channel, i) => i === 0 || channel === channelNumbers[i - 1] + 1);
    const mode = Object.hasOwn(audioModes, channelMode) ? audioModes[channelMode] : null;
    const mappingEditable = Number.isSafeInteger(component.uid) && !!source && embedded?.codec?.value === "PCM" && !!mode &&
        embedded.channels?.isCustom === false && channelNumbers.length === mode.count &&
        channelNumbers.every(Number.isInteger) && consecutive &&
        channels.every((item) => !item?.audioEssenceId?.value);
    const destination =
        channelNumbers.length > 0 && channelNumbers.every(Number.isInteger)
            ? `Embedded ${
                  consecutive && channelNumbers.length > 1
                      ? `${channelNumbers[0]}-${channelNumbers[channelNumbers.length - 1]}`
                      : channelNumbers.join(", ")
              }`
            : "Unavailable";

    const audioItems = [];
    if (!source) {
        audioItems.push({ name: "Source", value: "Unsupported source. View in the Appear UI." });
    }

    if (embedded) {
        audioItems.push(
            {
                name: "Channel Mode",
                value: (
                    mappingEditable ? (
                        <BugSelect
                            disabled={readOnly}
                            value={channelMode}
                            options={Object.entries(audioModes).map(([id, option]) => ({ id, label: option.label }))}
                            onChange={(event) => onUpdate(component.uid, "channelMode", event.target.value)}
                            slotProps={{ select: { inputProps: { "aria-label": `Audio ${index + 1} Channel Mode` } } }}
                        />
                    ) : (
                        <ReadOnlySelect
                            label={`Audio ${index + 1} Channel Mode`}
                            value={channelModes[channelMode] || displayValue(channelMode)}
                        />
                    )
                ),
            },
            {
                name: "Destination",
                value: mappingEditable && mode.starts.includes(channelNumbers[0]) ? (
                    <BugSelect
                        disabled={readOnly}
                        value={channelNumbers[0]}
                        options={mode.starts.map((start) => ({
                            id: start, label: `Embedded ${start}-${start + mode.count - 1}`,
                        }))}
                        onChange={(event) => onUpdate(component.uid, "destination", Number(event.target.value))}
                        slotProps={{ select: { inputProps: { "aria-label": `Audio ${index + 1} Destination` } } }}
                    />
                ) : <ReadOnlySelect label={`Audio ${index + 1} Destination`} value={destination} />,
            },
            embedded.channels?.isCustom && {
                name: "Mapping",
                value: "Custom mapping. View in the Appear UI.",
            },
            (showAdvanced || optionalValue(component.levelAdjustment) != null) && {
                name: "Adjust Level",
                value: (
                    <OptionalSetting
                        value={component.levelAdjustment}
                        label={`Audio ${index + 1} Level Adjustment`}
                        field="levelAdjustment"
                        onChange={(field, value) => onUpdate(component.uid, field, value)}
                        readOnly={readOnly || !source || embedded.codec?.value !== "PCM"}
                        passthrough={component.passthrough && !component.profile?.id?.value}
                    />
                ),
            },
            (showAdvanced || optionalValue(component.lipSyncAdjustment) != null) && {
                name: "Adjust Lip Sync",
                value: (
                    <OptionalSetting
                        value={component.lipSyncAdjustment}
                        label={`Audio ${index + 1} Lip Sync Adjustment`}
                        field="lipSyncAdjustment"
                        onChange={(field, value) => onUpdate(component.uid, field, value)}
                        readOnly={readOnly || !source || embedded.codec?.value !== "PCM"}
                        videoLatency={videoLatency}
                    />
                ),
            }
        );
    } else {
        audioItems.push({ name: "Output", value: "Unsupported output. View in the Appear UI." });
    }

    return (
        <>
            <BugDetailsCard
                title={`Audio ${index + 1}`}
                items={audioItems}
                closable={!readOnly && Number.isSafeInteger(component.uid)}
                onClose={() => onRemove(component.uid)}
            />
            {audio.backup?.value && (
                <Alert severity="info" sx={{ mb: 1 }}>
                    Backup audio is configured. View it in the Appear UI.
                </Alert>
            )}
        </>
    );
}

export default function MpegDecoderAudio({ panelId, serviceId }) {
    const panelConfig = useSelector((state) => state.panelConfig);
    const showAdvanced = panelConfig?.data?.showAdvanced;
    const protectedService =
        panelConfig?.status !== "success" || panelConfig.data?.protectedServices?.includes(serviceId);
    const sendAlert = useAlert();
    const [refresh, setRefresh] = useState(0);
    const pending = useDecoderDraft(panelId, serviceId);
    const audioUrl = `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/audio/${encodeURIComponent(serviceId)}`;
    const audio = useApiPoller({
        url: audioUrl,
        interval: 10000,
        forceRefresh: refresh,
    });
    usePanelToolbarEvent("refresh", () => {
        setRefresh((value) => value + 1);
    });

    const stage = async (action, uid, field, value) => {
        try {
            await pending.stageAudio({ action, uid, field, value });
            return true;
        } catch (error) {
            sendAlert(error.response?.data?.message || error.message || "Decoder audio could not be updated", {
                variant: "error",
            });
            return false;
        }
    };

    if (["idle", "loading"].includes(audio.status) || ["idle", "loading"].includes(pending.status))
        return <BugLoading />;
    if (audio.status !== "success") {
        return <Alert severity="error">Decoder audio is unavailable: {audio.error}</Alert>;
    }
    if (pending.status !== "success") {
        return <Alert severity="error">Pending decoder audio is unavailable: {pending.error}</Alert>;
    }

    const autoSelect = optionalValue(audio.data?.commonAudioOptions?.autoSelectUniqueAudioSourcePids);
    const autoSelectKnown = autoSelect === null || typeof autoSelect === "boolean";
    const audios = pending.data?.audio?.audios ?? audio.data.audios;
    return (
        <>
            {autoSelectKnown && autoSelect !== true && (
                <Alert severity="warning" sx={{ mb: 1 }}>
                    Automatic source PID selection is disabled. Manage manual PID selection in the Appear UI.
                </Alert>
            )}
            {!autoSelectKnown && (
                <Alert severity="warning" sx={{ mb: 1 }}>
                    Automatic source PID selection status is unavailable.
                </Alert>
            )}
            {audios.map((item, index) => (
                <AudioComponent
                    key={item?.main?.uid ?? index}
                    audio={item}
                    index={index}
                    showAdvanced={showAdvanced}
                    onRemove={(uid) => stage("remove", uid)}
                    onUpdate={(uid, field, value) => stage("update", uid, field, value)}
                    readOnly={protectedService || pending.busy || !Number.isSafeInteger(item?.main?.uid)}
                    videoLatency={audio.data.videoLatency}
                />
            ))}
            {!protectedService && audios.length < 8 && (
                <BugDetailsCardAdd onAdd={() => stage("add")} label="Add Audio" disabled={pending.busy} />
            )}
        </>
    );
}
