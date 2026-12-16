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
import CheckIcon from "@mui/icons-material/Check";
import EditIcon from "@mui/icons-material/Edit";
import SettingsInputComponentIcon from "@mui/icons-material/SettingsInputComponent";
import ToggleOffIcon from "@mui/icons-material/ToggleOff";
import ToggleOnIcon from "@mui/icons-material/ToggleOn";
import { Box } from "@mui/material";
import AxiosCommand from "@utils/AxiosCommand";
import { useAlert } from "@utils/Snackbar";
import { useNavigate } from "react-router-dom";
import BitrateDialog from "./BitrateDialog";
import ColorDialog from "./ColorDialog";
import ColorProfileDialog from "./ColorProfileDialog";
import LabelValueRows from "./LabelValueRows";
import LatencyDialog from "./LatencyDialog";
import ServiceAlarms from "./ServiceAlarms";
import VideoResolution from "./VideoResolution";

export default function EncoderServicesList({ panelId }) {
    const sendAlert = useAlert();
    const navigate = useNavigate();
    const { renameDialog } = useBugRenameDialog();
    const { customDialog } = useBugCustomDialog();
    const [forceRefresh, doForceRefresh] = useForceRefresh();
    const colorProfiles = useApiPoller({
        url: `/container/${panelId}/mpegencodeprofile/color`,
        interval: 20000,
    });

    useInterval(() => {
        doForceRefresh();
    }, 5000);

    const getLatencyLabel = (item) => {
        switch (item?.videoProfile?.latency) {
            case "ULL":
                return "Ultra Low";
            case "LOW":
                return "Low";
            case "NORMAL":
                return "Normal";
        }
        return "Unknown";
    };

    const handleRenameClicked = async (event, item) => {
        event.stopPropagation();
        const result = await renameDialog({
            title: "Edit service name",
            defaultValue: item.label,
            placeholder: item.serviceName,
            confirmButtonText: "Rename",
            allowBlank: true,
        });
        if (result === false) {
            return;
        }
        if (
            await AxiosCommand(`/container/${panelId}/mpegencoderservice/rename/${item.id}`, { serviceLabel: result })
        ) {
            sendAlert(result ? `Renamed service to ${result}` : "Reset service name", {
                broadcast: "true",
                variant: "success",
            });
            doForceRefresh();
        } else {
            sendAlert(result ? `Failed to rename service to ${result}` : "Failed to reset service name", {
                variant: "error",
            });
        }
    };

    const handleBitrateClicked = async (event, item) => {
        event.stopPropagation();
        const result = await customDialog({
            dialog: <BitrateDialog item={item} />,
        });
        if (result === false) {
            return;
        }
        if (
            await AxiosCommand(
                `/container/${panelId}/mpegencodeprofile/video/setbitrate/${encodeURIComponent(result)}`,
                { profileId: item.videoProfileId }
            )
        ) {
            sendAlert(`Updated bitrate`, {
                broadcast: "true",
                variant: "success",
            });
            doForceRefresh();
        } else {
            sendAlert(`Failed to update bitrate`, {
                variant: "error",
            });
        }
    };

    const handleLatencyClicked = async (event, item) => {
        event.stopPropagation();
        const result = await customDialog({
            dialog: <LatencyDialog item={item} />,
        });
        if (result === false) {
            return;
        }
        if (
            await AxiosCommand(
                `/container/${panelId}/mpegencodeprofile/video/setlatency/${encodeURIComponent(result)}`,
                { profileId: item.videoProfileId }
            )
        ) {
            sendAlert(`Updated latency`, {
                broadcast: "true",
                variant: "success",
            });
            doForceRefresh();
        } else {
            sendAlert(`Failed to update latency`, {
                variant: "error",
            });
        }
    };

    const handleColorClicked = async (event, item) => {
        event.stopPropagation();
        const result = await customDialog({
            dialog: <ColorDialog item={item} />,
        });
        if (result === false) {
            return;
        }
        if (
            await AxiosCommand(
                `/container/${panelId}/mpegencodeprofile/video/setcolor/${encodeURIComponent(
                    result.bitDepth
                )}/${encodeURIComponent(result.chromaSampling)}`,
                { profileId: item.videoProfileId }
            )
        ) {
            sendAlert(`Updated color depth`, {
                broadcast: "true",
                variant: "success",
            });
            doForceRefresh();
        } else {
            sendAlert(`Failed to update color depth`, {
                variant: "error",
            });
        }
    };

    const handleColorProfileClicked = async (event, item) => {
        event.stopPropagation();
        const result = await customDialog({
            dialog: <ColorProfileDialog item={item} profiles={colorProfiles.data} />,
        });
        if (result === false) return;
        if (
            await AxiosCommand(
                `/container/${panelId}/mpegencoderservice/setcolorprofile/${encodeURIComponent(item.id)}`,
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

    const handleDetailsClicked = (_event, item) => {
        navigate(`/panel/${panelId}/mpegencoder/${item.id}`);
    };

    const serviceToggle = async (checked, item) => {
        if (
            await AxiosCommand(`/container/${panelId}/mpegencoderservice/${checked ? `enable` : `disable`}/${item.id}`)
        ) {
            sendAlert(`${checked ? `Enabled` : `Disabled`} service: ${item.serviceName}`, { variant: "success" });
            doForceRefresh();
        } else {
            sendAlert(`Failed to ${checked ? `enable` : `disable`} service: ${item.serviceName}`, {
                variant: "error",
            });
        }
    };

    const handleSwitchChanged = (checked, item) => {
        serviceToggle(checked, item);
    };

    const handleEnableClicked = async (_event, item) => {
        return serviceToggle(true, item);
    };

    const handleDisableClicked = async (_event, item) => {
        return serviceToggle(false, item);
    };

    const handleProtectClicked = async (_event, item) => {
        if (
            await AxiosCommand(
                `/container/${panelId}/service/${item._protected ? "unprotect" : "protect"}/${encodeURIComponent(
                    item.id
                )}`
            )
        ) {
            doForceRefresh();
            sendAlert(`${item._protected ? "Unprotected" : "Protected"} service: ${item.serviceName}`, {
                variant: "success",
            });
        } else {
            sendAlert(`Failed to ${item._protected ? "unprotect" : "protect"} service: ${item.serviceName}`, {
                variant: "error",
            });
        }
    };

    return (
        <BugApiTable
            columns={[
                {
                    minWidth: "112px",
                    width: "112px",
                    noWrap: true,
                    hideWidth: 302,
                    content: (item) => (
                        <Box
                            sx={{
                                "& img": {
                                    width: "80px",
                                },
                            }}
                        >
                            {item.connectorIndex != null && (
                                <img
                                    src={`/container/${panelId}/thumb/${item.slot}/${
                                        item.connectorIndex
                                    }?${Date.now()}`}
                                    alt="thumbnail"
                                />
                            )}
                        </Box>
                    ),
                },
                {
                    title: "Status",
                    width: 60,
                    align: "center",
                    content: (item) => <ServiceAlarms alarms={item.alarms} active={item.active} enabled={item.enabled} />,
                },
                {
                    noPadding: true,
                    hideWidth: 838,
                    width: 70,
                    content: (item) => {
                        return (
                            <BugApiSwitch
                                checked={item.enabled}
                                onChange={(checked) => handleSwitchChanged(checked, item)}
                                disabled={item._protected}
                            />
                        );
                    },
                },
                {
                    minWidth: "140px",
                    noWrap: true,
                    title: "Name",
                    content: (item) => {
                        if (item.label) {
                            return (
                                <>
                                    <BugTableLinkButton
                                        disabled={item._protected}
                                        onClick={(event) => handleRenameClicked(event, item)}
                                    >
                                        {item.label}
                                    </BugTableLinkButton>
                                    <BugTableLinkButton disabled>{item.serviceName}</BugTableLinkButton>
                                </>
                            );
                        }
                        return (
                            <BugTableLinkButton
                                disabled={item._protected}
                                onClick={(event) => handleRenameClicked(event, item)}
                            >
                                {item.serviceName}
                            </BugTableLinkButton>
                        );
                    },
                },
                {
                    minWidth: "6rem",
                    hideWidth: 1334,
                    width: "6rem",
                    align: "center",
                    noWrap: true,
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
                    minWidth: "70px",
                    noWrap: true,
                    hideWidth: 920,
                    align: "center",
                    title: "Bitrate",
                    content: (item) => (
                        <>
                            <BugTableLinkButton
                                sx={{ textAlign: "center", marginInline: "auto" }}
                                disabled={item._protected || item?.videoProfile?.bitrateMode !== "CBR"}
                                onClick={(event) => handleBitrateClicked(event, item)}
                            >
                                {item?.videoProfile?.bitrateText}
                            </BugTableLinkButton>
                        </>
                    ),
                },
                {
                    minWidth: "90px",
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
                                <BugTableLinkButton
                                    sx={{ textAlign: "center", marginInline: "auto" }}
                                    disabled={item._protected}
                                    onClick={(event) => handleColorClicked(event, item)}
                                >
                                    {item?.videoProfile?.bitDepth} bit <BugDotSeparator />{" "}
                                    {item?.videoProfile?._chromaSampling}
                                </BugTableLinkButton>
                                {item.colorProfileAvailable && (
                                    <BugTableLinkButton
                                        sx={{
                                            textAlign: "center",
                                            marginInline: "auto",
                                            color: profileLabel ? "text.primary" : "text.secondary",
                                        }}
                                        disabled={item._protected || colorProfiles.status !== "success" || !Array.isArray(colorProfiles.data)}
                                        onClick={(event) => handleColorProfileClicked(event, item)}
                                    >
                                        {item.colorProfileId
                                            ? profileLabel || "Color profile unavailable"
                                            : "No color profile"}
                                    </BugTableLinkButton>
                                )}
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
                            disabled={item._protected}
                            onClick={(event) => handleLatencyClicked(event, item)}
                        >
                            {getLatencyLabel(item)}
                        </BugTableLinkButton>
                    ),
                },
                {
                    minWidth: "170px",
                    noWrap: true,
                    hideWidth: 1470,
                    title: "Resolution",
                    content: (item) => <VideoResolution {...item.videoResolution} />,
                },
                {
                    minWidth: "70px",
                    align: "center",
                    noWrap: true,
                    hideWidth: 1540,
                    title: "Codec",
                    content: (item) => item?.videoProfile?.codec,
                },
                {
                    minWidth: "70px",
                    noWrap: true,
                    hideWidth: 990,
                    align: "center",
                    title: "Audio",
                    content: (item) =>
                        item.audio && (
                            <Box
                                sx={{
                                    color:
                                        item.enabled !== true
                                            ? "text.secondary"
                                            : item.audio.running !== null && item.audio.configured > item.audio.running
                                              ? "warning.main"
                                              : "text.primary",
                                }}
                            >
                                {item.audio.running ?? "Unavailable"} / {item.audio.configured}
                            </Box>
                        ),
                },
                {
                    minWidth: "180px",
                    noWrap: true,
                    hideWidth: 770,
                    title: "Outputs",
                    content: (item) => {
                        if (!item.outputsKnown || item.outputs.length === 0) {
                            return "";
                        }
                        return item.outputs.map((o) => (
                            <Box key={o.key} sx={{ padding: "4px" }}>
                                {o.label}
                                <LabelValueRows
                                    align={["right", "left"]}
                                    rows={o.interfaces.map((ipInterface, index) => ({
                                        id: `${o.key}-${ipInterface.interfaceId}-${index}`,
                                        label: ipInterface.interfaceName || "Unknown interface",
                                        values: [ipInterface.address, `:${ipInterface.port}`],
                                    }))}
                                />
                            </Box>
                        ));
                    },
                },
            ]}
            menuItems={[
                {
                    title: "View Details",
                    icon: <SettingsInputComponentIcon fontSize="small" />,
                    onClick: handleDetailsClicked,
                },
                {
                    title: "Rename",
                    disabled: (item) => item._protected,
                    icon: <EditIcon fontSize="small" />,
                    onClick: handleRenameClicked,
                },
                {
                    title: "-",
                },
                {
                    title: "Enable",
                    disabled: (item) => item["admin-state"] || item._protected,
                    icon: <ToggleOnIcon fontSize="small" />,
                    onClick: handleEnableClicked,
                },
                {
                    title: "Disable",
                    disabled: (item) => !item["admin-state"] || item._protected,
                    icon: <ToggleOffIcon fontSize="small" />,
                    onClick: handleDisableClicked,
                },
                {
                    title: "-",
                },
                {
                    title: "Protect",
                    icon: (item) => (item._protected ? <CheckIcon fontSize="small" /> : null),
                    onClick: handleProtectClicked,
                },
            ]}
            apiUrl={`/container/${panelId}/mpegencoderservice`}
            panelId={panelId}
            hideHeader={false}
            noData={
                <BugNoData
                    panelId={panelId}
                    title="No encoder services found"
                    message="Click to edit panel configuration"
                    showConfigButton={true}
                />
            }
            rowHeight="68px"
            sortable
            forceRefresh={forceRefresh}
            onRowClick={handleDetailsClicked}
        />
    );
}
