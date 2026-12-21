import BugToolbarWrapper from "@core/BugToolbarWrapper";
import { useApiPoller } from "@hooks/ApiPoller";
import { usePanelToolbarEventTrigger } from "@hooks/PanelToolbarEvent";
import CheckIcon from "@mui/icons-material/Check";
import LaunchIcon from "@mui/icons-material/Launch";
import SaveIcon from "@mui/icons-material/Save";
import UndoIcon from "@mui/icons-material/Undo";
import { Button, Divider, ListItemIcon, ListItemText, MenuItem } from "@mui/material";
import AxiosPut from "@utils/AxiosPut";
import { useAlert } from "@utils/Snackbar";
import axios from "axios";
import { useState } from "react";
import { useSelector } from "react-redux";
import { useParams } from "react-router-dom";

export default function MpegDecoderToolbar({ panelId, ...props }) {
    const sendAlert = useAlert();
    const panelConfig = useSelector((state) => state.panelConfig);
    const { serviceId } = useParams();
    const [busy, setBusy] = useState(false);
    const [refresh, setRefresh] = useState(0);
    const triggerPanelEvent = usePanelToolbarEventTrigger();
    const pending = useApiPoller({
        url: `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/input/${encodeURIComponent(serviceId)}/draft`,
        interval: 1000,
        forceRefresh: refresh,
    });
    const pendingAudio = useApiPoller({
        url: `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/audio/${encodeURIComponent(serviceId)}/draft`,
        interval: 1000,
        forceRefresh: refresh,
    });
    const isProtected = panelConfig?.status !== "success" || panelConfig.data?.protectedServices?.includes(serviceId);
    const canSave =
        pending.status === "success" &&
        pendingAudio.status === "success" &&
        (!pending.data || !!(pending.data.sourceId || pending.data.newInput)) &&
        !!(pending.data || pendingAudio.data) &&
        !isProtected &&
        !busy;
    const canCancel =
        pending.status === "success" &&
        pendingAudio.status === "success" &&
        !!(pending.data || pendingAudio.data) && !busy;

    const updatePending = async (save) => {
        const creatingInput = save && !!pending.data?.newInput;
        let inputCompleted = false;
        let inputResult;
        setBusy(true);
        try {
            if (creatingInput) {
                triggerPanelEvent(`decoderInputCreating:${panelId}:${serviceId}`);
                sendAlert("Creating IP input. The device may take a while.", { variant: "info" });
            }
            if (pending.data) {
                const url = save
                    ? `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/input/${encodeURIComponent(serviceId)}/save`
                    : `/container/${encodeURIComponent(panelId)}/localdata/revert/${encodeURIComponent(serviceId)}`;
                const response = save ? await axios.post(url) : await axios.get(url);
                if (response.data?.status !== "success") {
                    throw new Error(response.data?.message || "The operation was not confirmed");
                }
                inputResult = response.data.data;
                inputCompleted = true;
            }
            if (pendingAudio.data) {
                const url = `/container/${encodeURIComponent(panelId)}/mpegdecoderservice/audio/${encodeURIComponent(serviceId)}`;
                const response = save ? await axios.post(`${url}/save`) : await axios.delete(`${url}/draft`);
                if (response.data?.status !== "success") {
                    throw new Error(response.data?.message || "The audio operation was not confirmed");
                }
            }
            if (creatingInput) {
                sendAlert("IP input created and decoder input saved", { variant: "success" });
            }
            if (save && inputResult?.removal === "retained") {
                sendAlert("Decoder input saved. The old IP input is still in use and was retained.", {
                    variant: "warning",
                    autoHideDuration: 30000,
                });
            } else if (!creatingInput) {
                let message = "Reverted pending decoder changes";
                if (save) {
                    message = pendingAudio.data
                        ? "Saved decoder changes"
                        : inputResult?.updated
                          ? "Saved IP input settings"
                          : "Saved decoder input";
                }
                sendAlert(message, { variant: "success" });
            }
        } catch (error) {
            const message = error.response?.data?.message || error.message || "Decoder changes could not be updated";
            sendAlert(
                inputCompleted ? `Decoder input was ${save ? "saved" : "reverted"}, but audio failed: ${message}` : message,
                { variant: "error" }
            );
        } finally {
            setRefresh((value) => value + 1);
            triggerPanelEvent("refresh");
            setBusy(false);
        }
    };

    const handleShowAdvancedClicked = async () => {
        const response = await AxiosPut(
            `/api/panelconfig/${panelId}`,
            { showAdvanced: !panelConfig?.data?.showAdvanced },
            { includeResponse: true }
        );
        if (!response) {
            sendAlert("Failed to update advanced view", { variant: "error" });
        }
    };

    const handleLaunchClicked = () => {
        if (panelConfig?.data?.address) {
            const url = `https://${panelConfig.data.address}`;
            const newWindow = window.open(url, "_blank", "noopener,noreferrer");
            if (newWindow) newWindow.opener = null;
        }
    };

    const buttons = (
        <>
            <Button disabled={!canSave} variant="outlined" startIcon={<SaveIcon />} onClick={() => updatePending(true)}>
                Save
            </Button>
            <Button disabled={!canCancel} variant="outlined" onClick={() => updatePending(false)}>
                Cancel
            </Button>
        </>
    );

    const menuItems = [
        <Divider key="divider1" />,
        <MenuItem key="save" disabled={!canSave} onClick={() => updatePending(true)}>
            <ListItemIcon>
                <SaveIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Save Changes" />
        </MenuItem>,
        <MenuItem key="cancel" disabled={!canCancel} onClick={() => updatePending(false)}>
            <ListItemIcon>
                <UndoIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Cancel" />
        </MenuItem>,
        <Divider key="divider" />,
        <MenuItem key="showadvanced" onClick={handleShowAdvancedClicked}>
            <ListItemIcon>{panelConfig?.data?.showAdvanced ? <CheckIcon fontSize="small" /> : null}</ListItemIcon>
            <ListItemText primary="Show Advanced" />
        </MenuItem>,
        <MenuItem key="launch" onClick={handleLaunchClicked}>
            <ListItemIcon>
                <LaunchIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Launch device webpage" />
        </MenuItem>,
    ];

    return <BugToolbarWrapper {...props} buttons={buttons} menuItems={menuItems} onClick={null} />;
}
