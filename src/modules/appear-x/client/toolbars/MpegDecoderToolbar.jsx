import BugToolbarWrapper from "@core/BugToolbarWrapper";
import { usePanelToolbarEventTrigger } from "@hooks/PanelToolbarEvent";
import CheckIcon from "@mui/icons-material/Check";
import LaunchIcon from "@mui/icons-material/Launch";
import SaveIcon from "@mui/icons-material/Save";
import UndoIcon from "@mui/icons-material/Undo";
import { Button, Divider, ListItemIcon, ListItemText, MenuItem } from "@mui/material";
import AxiosPut from "@utils/AxiosPut";
import { useAlert } from "@utils/Snackbar";
import { useSelector } from "react-redux";
import { useParams } from "react-router-dom";
import useDecoderDraft from "../components/useDecoderDraft";

export default function MpegDecoderToolbar({ panelId, ...props }) {
    const sendAlert = useAlert();
    const panelConfig = useSelector((state) => state.panelConfig);
    const { serviceId } = useParams();
    const triggerPanelEvent = usePanelToolbarEventTrigger();
    const pending = useDecoderDraft(panelId, serviceId);
    const isProtected = panelConfig?.status !== "success" || panelConfig.data?.protectedServices?.includes(serviceId);
    const hasPending = pending.status === "success" && !!pending.data;
    const canSave =
        hasPending &&
        (!pending.data?.input || !!(pending.data.input.sourceId || pending.data.input.newInput)) &&
        !isProtected &&
        !pending.busy;
    const canCancel = hasPending && !pending.busy;

    const updatePending = async (save) => {
        const creatingInput = save && !!pending.data?.input?.newInput;
        try {
            if (creatingInput) {
                triggerPanelEvent(`decoderInputCreating:${panelId}:${serviceId}`);
                sendAlert("Creating IP input. The device may take a while.", { variant: "info" });
            }
            const result = save ? await pending.save() : await pending.cancel();
            if (creatingInput) {
                sendAlert("IP input created and decoder input saved", { variant: "success" });
            }
            if (save && result.input?.removal === "retained") {
                sendAlert("Decoder input saved. The old IP input is still in use and was retained.", {
                    variant: "warning",
                    autoHideDuration: 30000,
                });
            } else if (!creatingInput) {
                let message = "Reverted pending decoder changes";
                if (save) {
                    message = result.audio || result.output
                        ? "Saved decoder changes"
                        : result.input?.updated
                          ? "Saved IP input settings"
                          : "Saved decoder input";
                }
                sendAlert(message, { variant: "success" });
            }
        } catch (error) {
            const message = error.response?.data?.message || error.message || "Decoder changes could not be updated";
            sendAlert(message, { variant: "error" });
        } finally {
            triggerPanelEvent("refresh");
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
            <Button
                disabled={!canSave}
                variant="outlined"
                color={hasPending ? "warning" : "primary"}
                sx={{ marginLeft: "0.5rem" }}
                startIcon={<SaveIcon />}
                onClick={() => updatePending(true)}
            >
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
