import BugDetailsCard from "@core/BugDetailsCard";
import BugDetailsCardAdd from "@core/BugDetailsCardAdd";
import BugLoading from "@core/BugLoading";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { useApiPoller } from "@hooks/ApiPoller";
import { usePanelToolbarEvent } from "@hooks/PanelToolbarEvent";
import { Alert, Box, Switch } from "@mui/material";
import { useAlert } from "@utils/Snackbar";
import axios from "axios";
import { useState } from "react";
import { useSelector } from "react-redux";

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
const channelCounts = {
    MONO: 1,
    DUALMONO: 2,
    STEREO: 2,
    SURROUND_31: 4,
    SURROUND_51: 6,
    SURROUND_71: 8,
    SURROUND_514: 10,
    SURROUND_714: 12,
    SURROUND_916: 16,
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

function OptionalSetting({ value, unit, label, textField = false }) {
    const setting = optionalValue(value);
    if (setting === undefined) return "Unavailable";
    const displayed = `${setting}${unit ? ` ${unit}` : ""}`;
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Switch disabled checked={setting !== null} slotProps={{ input: { "aria-label": label } }} />
            {setting !== null &&
                (textField ? (
                    <BugTextField
                        disabled
                        value={displayed}
                        slotProps={{ htmlInput: { "aria-label": `${label} value` } }}
                    />
                ) : (
                    <ReadOnlySelect label={`${label} value`} value={displayed} />
                ))}
        </Box>
    );
}

function AudioComponent({ audio, index, showAdvanced, onRemove, readOnly }) {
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
    let channelNumbers = Array.isArray(channels) ? channels.map((item) => item?.channel) : [];
    if (
        embedded?.channels?.isCustom === false &&
        channelNumbers.length === 1 &&
        Number.isInteger(channelNumbers[0]) &&
        channelCounts[channelMode]
    ) {
        channelNumbers = Array.from({ length: channelCounts[channelMode] }, (_, index) => channelNumbers[0] + index);
    }
    const consecutive = channelNumbers.every((channel, i) => i === 0 || channel === channelNumbers[i - 1] + 1);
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
                    <ReadOnlySelect
                        label={`Audio ${index + 1} Channel Mode`}
                        value={channelModes[channelMode] || displayValue(channelMode)}
                    />
                ),
            },
            {
                name: "Destination",
                value: <ReadOnlySelect label={`Audio ${index + 1} Destination`} value={destination} />,
            },
            embedded.channels?.isCustom && {
                name: "Mapping",
                value: "Custom mapping. View in the Appear UI.",
            },
            showAdvanced && {
                name: "Adjust Level",
                value: (
                    <OptionalSetting
                        value={component.levelAdjustment}
                        unit="dB"
                        label={`Audio ${index + 1} Level Adjustment`}
                    />
                ),
            },
            showAdvanced && {
                name: "Adjust Lip Sync",
                value: (
                    <OptionalSetting
                        value={component.lipSyncAdjustment}
                        unit="ms"
                        label={`Audio ${index + 1} Lip Sync Adjustment`}
                        textField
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
    const [staging, setStaging] = useState(false);
    const [stagedAudios, setStagedAudios] = useState(undefined);
    const audioUrl = `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/audio/${encodeURIComponent(serviceId)}`;
    const audio = useApiPoller({
        url: audioUrl,
        interval: 10000,
        forceRefresh: refresh,
    });
    const pending = useApiPoller({
        url: `${audioUrl}/draft`,
        interval: 1000,
        forceRefresh: refresh,
    });

    usePanelToolbarEvent("refresh", () => {
        setStagedAudios(undefined);
        setRefresh((value) => value + 1);
    });

    const stage = async (action, uid) => {
        setStaging(true);
        try {
            const response = await axios.post(`${audioUrl}/draft`, { action, uid });
            if (response.data?.status !== "success") {
                throw new Error(response.data?.message || "Pending decoder audio could not be saved");
            }
            setStagedAudios(response.data.data?.audios ?? audio.data.audios);
            setRefresh((value) => value + 1);
        } catch (error) {
            sendAlert(error.response?.data?.message || error.message || "Decoder audio could not be updated", {
                variant: "error",
            });
        } finally {
            setStaging(false);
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
    const audios = stagedAudios ?? pending.data?.audios ?? audio.data.audios;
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
                    readOnly={protectedService || staging}
                />
            ))}
            {!protectedService && audios.length < 8 && (
                <BugDetailsCardAdd onAdd={() => stage("add")} label="Add Audio" disabled={staging} />
            )}
        </>
    );
}
