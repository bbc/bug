import BugApiSwitch from "@core/BugApiSwitch";
import BugApiTable from "@core/BugApiTable";
import { useBugCustomDialog } from "@core/BugCustomDialog";
import BugDotSeparator from "@core/BugDotSeparator";
import BugNoData from "@core/BugNoData";
import { useBugRenameDialog } from "@core/BugRenameDialog";
import BugTableLinkButton from "@core/BugTableLinkButton";
import { useApiPoller } from "@hooks/ApiPoller";
import { useForceRefresh } from "@hooks/ForceRefresh";
import { useInterval } from "@hooks/Interval";
import { Box, Typography } from "@mui/material";
import AxiosCommand from "@utils/AxiosCommand";
import { useAlert } from "@utils/Snackbar";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ColorProfileDialog from "./ColorProfileDialog";
import DecoderLatencyDialog from "./DecoderLatencyDialog";
import LabelValueRows from "./LabelValueRows";
import ServiceAlarms from "./ServiceAlarms";
import VideoResolution from "./VideoResolution";

const getLatencyLabel = (latency) => {
    switch (latency) {
        case "ULL":
            return "Ultra Low";
        case "LOW":
            return "Low";
        case "NORMAL":
            return "Normal";
        default:
            return "Unknown";
    }
};

const getBitrateLabel = (bitrate) => {
    if (!Number.isFinite(bitrate) || bitrate <= 0) return "";

    const gigabits = bitrate >= 1024 ** 3;
    return `${(bitrate / 1024 ** (gigabits ? 3 : 2)).toFixed(2)} ${gigabits ? "Gb/s" : "Mb/s"}`;
};

function DecoderThumbnail({ panelId, thumbnail, thumbnailTime }) {
    const [unavailable, setUnavailable] = useState(false);

    return (
        <>
            <Box
                component="img"
                src={`/container/${panelId}/thumb/${thumbnail.slot}/${thumbnail.connectorIndex}?${thumbnailTime}`}
                alt={`${thumbnail.slotPort || "Decoder output"} thumbnail`}
                onLoad={() => setUnavailable(false)}
                onError={() => setUnavailable(true)}
                sx={{ width: "80px", display: unavailable ? "none" : "block" }}
            />
            {unavailable && <Typography variant="body2">Thumbnail unavailable</Typography>}
        </>
    );
}

export default function MpegDecoderServicesList({ panelId }) {
    const navigate = useNavigate();
    const [thumbnailTime, setThumbnailTime] = useState(Date.now);
    const [forceRefresh, doForceRefresh] = useForceRefresh();
    const sendAlert = useAlert();
    const { renameDialog } = useBugRenameDialog();
    const { customDialog } = useBugCustomDialog();
    const colorProfiles = useApiPoller({
        url: `/container/${panelId}/mpegdecoderservice/colorprofiles`,
        interval: 20000,
    });
    useInterval(() => setThumbnailTime(Date.now()), 5000);

    const handleRenameClicked = async (event, item) => {
        event.stopPropagation();
        const result = await renameDialog({
            title: "Edit service name",
            defaultValue: item.label,
            placeholder: "Decoder output",
            confirmButtonText: "Rename",
            allowBlank: false,
            textFieldProps: { required: true },
        });
        if (result === false) return;
        if (typeof result !== "string" || !result.trim()) {
            sendAlert("Service name cannot be blank", { variant: "error" });
            return;
        }
        if (
            await AxiosCommand(`/container/${panelId}/mpegdecoderservice/rename/${encodeURIComponent(item.id)}`, {
                serviceLabel: result,
            })
        ) {
            sendAlert(`Renamed service to ${result}`, {
                broadcast: "true",
                variant: "success",
            });
            doForceRefresh();
        } else {
            sendAlert(`Failed to rename service to ${result}`, {
                variant: "error",
            });
        }
    };

    const handleSwitchChanged = async (checked, item) => {
        const action = checked ? "enable" : "disable";
        if (await AxiosCommand(`/container/${panelId}/mpegdecoderservice/${action}/${encodeURIComponent(item.id)}`)) {
            sendAlert(`${checked ? "Enabled" : "Disabled"} decoder: ${item.label || "Decoder output"}`, {
                variant: "success",
            });
            doForceRefresh();
        } else {
            sendAlert(`Failed to ${action} decoder: ${item.label || "Decoder output"}`, { variant: "error" });
        }
    };

    const handleColorProfileClicked = async (event, item) => {
        event.stopPropagation();
        const result = await customDialog({ dialog: <ColorProfileDialog item={item} profiles={colorProfiles.data} /> });
        if (result === false) return;
        if (
            await AxiosCommand(
                `/container/${panelId}/mpegdecoderservice/setcolorprofile/${encodeURIComponent(item.id)}`,
                {
                    profileId: result,
                }
            )
        ) {
            sendAlert("Updated color profile", { broadcast: "true", variant: "success" });
            doForceRefresh();
        } else {
            sendAlert("Failed to update color profile", { variant: "error" });
        }
    };

    const handleLatencyClicked = async (event, item) => {
        event.stopPropagation();
        const result = await customDialog({ dialog: <DecoderLatencyDialog item={item} /> });
        if (result === false) return;
        if (
            await AxiosCommand(`/container/${panelId}/mpegdecoderservice/setlatency/${encodeURIComponent(item.id)}`, {
                profileId: item.videoProfileId,
                latency: result,
            })
        ) {
            sendAlert("Updated latency", { broadcast: "true", variant: "success" });
            doForceRefresh();
        } else {
            sendAlert("Failed to update latency", { variant: "error" });
        }
    };

    return (
        <BugApiTable
            apiUrl={`/container/${panelId}/mpegdecoderservice`}
            refreshInterval={5000}
            forceRefresh={forceRefresh}
            rowHeight="68px"
            onRowClick={(_event, item) => navigate(`/panel/${panelId}/mpegdecoder/${encodeURIComponent(item.id)}`)}
            noData={<BugNoData title="No decoder services found" showConfigButton={false} />}
            columns={[
                {
                    width: "112px",
                    minWidth: "112px",
                    hideWidth: 302,
                    content: (item) =>
                        item.thumbnail && (
                            <DecoderThumbnail
                                panelId={panelId}
                                thumbnail={item.thumbnail}
                                thumbnailTime={thumbnailTime}
                            />
                        ),
                },
                {
                    title: "Status",
                    width: 60,
                    align: "center",
                    content: (item) => (
                        <ServiceAlarms alarms={item.alarms} active={item.active} enabled={item.enabled} />
                    ),
                },
                {
                    noPadding: true,
                    width: 70,
                    content: (item) => (
                        <BugApiSwitch
                            checked={item.enabled === true}
                            disabled={typeof item.enabled !== "boolean"}
                            onChange={(checked) => handleSwitchChanged(checked, item)}
                            title="Controls the decoder, not its IP input"
                        />
                    ),
                },
                {
                    title: "Name",
                    minWidth: "140px",
                    content: (item) => (
                        <BugTableLinkButton onClick={(event) => handleRenameClicked(event, item)}>
                            {item.label || "Decoder output"}
                        </BugTableLinkButton>
                    ),
                },
                {
                    title: "Source",
                    minWidth: "140px",
                    content: (item) => (
                        <>
                            {item.sources.map((source) => (
                                <Box key={JSON.stringify([source.name, source.parentName])}>
                                    {source.name && <Box>{source.name}</Box>}
                                    {source.parentName && (
                                        <Typography variant="body2" color="text.secondary">
                                            {source.parentName}
                                        </Typography>
                                    )}
                                </Box>
                            ))}
                        </>
                    ),
                },
                {
                    minWidth: "7rem",
                    hideWidth: 1334,
                    width: "7rem",
                    noWrap: true,
                    align: "center",
                    title: "Slot/port",
                    content: (item) => (
                        <>
                            {item.slot}
                            <BugDotSeparator sx={{ mx: 1 }} />
                            {item.port}
                        </>
                    ),
                },
                {
                    title: "Bitrate",
                    minWidth: "120px",
                    width: "120px",
                    noWrap: true,
                    content: (item) =>
                        !item.addressesInternal && (
                            <>
                                {item.addresses.some((address) => getBitrateLabel(address.bitrate)) && (
                                    <LabelValueRows
                                        rows={item.addresses.map((address, index) => ({
                                            id: `${address.interfaceId}-${address.address}-${address.port}-${index}`,
                                            label: address.interfaceName || "Unknown interface",
                                            values: [getBitrateLabel(address.bitrate)],
                                        }))}
                                    />
                                )}
                                {!item.addressesKnown && <Box>Unavailable</Box>}
                            </>
                        ),
                },
                {
                    minWidth: "110px",
                    noWrap: true,
                    hideWidth: 1210,
                    align: "center",
                    title: "Color",
                    content: (item) => {
                        const profileLabel =
                            item.colorProfileId &&
                            colorProfiles.status === "success" &&
                            colorProfiles.data?.find((profile) => profile.id === item.colorProfileId)?.label;
                        return (
                            <>
                                <Box sx={{ color: item.videoColor ? "text.primary" : "text.secondary" }}>
                                    {item.videoColor || "Unavailable"}
                                </Box>
                                <BugTableLinkButton
                                    sx={{
                                        textAlign: "center",
                                        marginInline: "auto",
                                        color: profileLabel ? "text.primary" : "text.secondary",
                                    }}
                                    disabled={colorProfiles.status !== "success" || !Array.isArray(colorProfiles.data)}
                                    onClick={(event) => handleColorProfileClicked(event, item)}
                                >
                                    {item.colorProfileId
                                        ? profileLabel || "Color profile unavailable"
                                        : "No color profile"}
                                </BugTableLinkButton>
                            </>
                        );
                    },
                },
                {
                    minWidth: "100px",
                    noWrap: true,
                    hideWidth: 1090,
                    title: "Latency",
                    align: "center",
                    content: (item) => (
                        <BugTableLinkButton
                            sx={{ textAlign: "center", marginInline: "auto" }}
                            disabled={!item.videoProfile?.canSetLatency}
                            onClick={(event) => handleLatencyClicked(event, item)}
                        >
                            {getLatencyLabel(item.videoProfile?.latency)}
                        </BugTableLinkButton>
                    ),
                },
                {
                    title: "Resolution",
                    minWidth: "140px",
                    width: "140px",
                    noWrap: true,
                    hideWidth: 1090,
                    content: (item) => <VideoResolution {...item.videoResolution} />,
                },
                {
                    minWidth: "70px",
                    noWrap: true,
                    hideWidth: 1540,
                    align: "center",
                    title: "Codec",
                    content: (item) => item.inputCodec,
                },
                {
                    title: "Audio",
                    minWidth: "80px",
                    noWrap: true,
                    align: "center",
                    content: (item) =>
                        item.audio && (
                            <Box
                                sx={{
                                    color:
                                        item.enabled !== true
                                            ? "text.secondary"
                                            : item.audio.running !== null &&
                                                item.audio.running !== item.audio.configured
                                              ? "warning.main"
                                              : "text.primary",
                                }}
                            >
                                {item.audio.running ?? "Unavailable"} / {item.audio.configured}
                            </Box>
                        ),
                },
                {
                    title: "Input",
                    minWidth: "180px",
                    content: (item) =>
                        item.addressesInternal ? (
                            <Box>Internal</Box>
                        ) : (
                            <>
                                <LabelValueRows
                                    align={["right", "left"]}
                                    rows={item.addresses.map((address, index) => ({
                                        id: `${address.interfaceId}-${address.address}-${address.port}-${index}`,
                                        label: address.interfaceName || "Unknown interface",
                                        values: [address.address, `:${address.port}`],
                                    }))}
                                />
                                {!item.addressesKnown && <Box>Unavailable; see Appear UI</Box>}
                            </>
                        ),
                },
            ]}
        />
    );
}
