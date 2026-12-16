import BugDetailsCard from "@core/BugDetailsCard";
import BugLoading from "@core/BugLoading";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { useApiPoller } from "@hooks/ApiPoller";
import { Alert, Box, Switch } from "@mui/material";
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

function AudioComponent({ audio, index, showAdvanced }) {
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
            <BugDetailsCard title={`Audio ${index + 1}`} items={audioItems} />
            {audio.backup?.value && (
                <Alert severity="info" sx={{ mb: 1 }}>
                    Backup audio is configured. View it in the Appear UI.
                </Alert>
            )}
        </>
    );
}

export default function MpegDecoderAudio({ panelId, serviceId }) {
    const showAdvanced = useSelector((state) => state.panelConfig?.data?.showAdvanced);
    const audio = useApiPoller({
        url: `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/audio/${encodeURIComponent(serviceId)}`,
        interval: 10000,
    });

    if (audio.status === "idle" || audio.status === "loading") return <BugLoading />;
    if (audio.status !== "success") {
        return <Alert severity="error">Decoder audio is unavailable: {audio.error}</Alert>;
    }

    const autoSelect = optionalValue(audio.data?.commonAudioOptions?.autoSelectUniqueAudioSourcePids);
    const autoSelectKnown = autoSelect === null || typeof autoSelect === "boolean";
    return (
        <>
            <Alert severity="info" sx={{ mb: 1 }}>
                Audio settings are read-only. Manage changes in the Appear UI.
            </Alert>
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
            {audio.data.audios.length === 0 && <Alert severity="info">No audio components configured.</Alert>}
            {audio.data.audios.map((item, index) => (
                <AudioComponent key={item?.main?.uid ?? index} audio={item} index={index} showAdvanced={showAdvanced} />
            ))}
        </>
    );
}
