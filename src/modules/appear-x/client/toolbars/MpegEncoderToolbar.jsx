import BugApiButton from "@core/BugApiButton";
import BugToolbarWrapper from "@core/BugToolbarWrapper";
import CheckIcon from "@mui/icons-material/Check";
import LaunchIcon from "@mui/icons-material/Launch";
import SaveIcon from "@mui/icons-material/Save";
import UndoIcon from "@mui/icons-material/Undo";
import { Button, Divider, ListItemIcon, ListItemText, MenuItem } from "@mui/material";
import AxiosPut from "@utils/AxiosPut";
import { useAlert } from "@utils/Snackbar";
import { useSelector } from "react-redux";
import { useParams } from "react-router-dom";
import useEncoderDraft from "../components/useEncoderDraft";
export default function Toolbar({ panelId, ...props }) {
    const sendAlert = useAlert();
    const panelConfig = useSelector((state) => state.panelConfig);
    const panel = useSelector((state) => state.panel);
    const params = useParams();

    const draft = useEncoderDraft(panelId, params.serviceId);
    const isProtected = panelConfig?.data?.protectedServices?.includes(params.serviceId) ?? false;
    const hasCritical = panel.data._status && panel.data._status.filter((x) => x.type === "critical").length > 0;
    const canCancel = draft.pending && !draft.busy;
    const canSave = canCancel && !isProtected;

    const handleLaunchClicked = async (_event, _item) => {
        if (panelConfig?.data?.address) {
            const url = `https://${panelConfig.data.address}`;
            const newWindow = window.open(url, "_blank", "noopener,noreferrer");
            if (newWindow) newWindow.opener = null;
        }
    };

    const handleCancelClicked = async (_event, _item) => {
        try {
            await draft.cancel();
        } catch (error) {
            sendAlert(error.response?.data?.message || error.message, {
                variant: "error",
            });
        }
    };

    const handleSaveClicked = async (_event, _item) => {
        sendAlert("Saving service config ... please wait", {
            variant: "info",
        });
        try {
            await draft.save();
            sendAlert("Saved service config", {
                broadcast: "true",
                variant: "success",
            });
        } catch (error) {
            sendAlert(
                error.response?.data?.message ||
                    error.message ||
                    "Save was not confirmed. Check the device state before retrying.",
                { variant: "error", autoHideDuration: 30000 }
            );
        }
    };

    const handleShowAdvancedClicked = async (_event, _item) => {
        await AxiosPut(`/api/panelconfig/${panelId}`, {
            showAdvanced: !panelConfig?.data?.showAdvanced,
        });
    };

    const toolbarProps = { ...props };

    const buttons = () => (
        <>
            <BugApiButton
                key="save_button"
                disabled={!canSave || hasCritical}
                variant="outlined"
                color={draft.pending ? "warning" : "primary"}
                sx={{ marginLeft: "0.5rem" }}
                onClick={handleSaveClicked}
                timeout={5000}
                icon={<SaveIcon />}
            >
                Save
            </BugApiButton>
            <Button
                key="cancel_button"
                disabled={!canCancel || hasCritical}
                variant="outlined"
                color="primary"
                onClick={handleCancelClicked}
            >
                Cancel
            </Button>
        </>
    );

    const menuItems = () => {
        return [
            <Divider key="divider1" />,
            <MenuItem key="save" disabled={!canSave} onClick={handleSaveClicked}>
                <ListItemIcon>
                    <SaveIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="Save Changes" />
            </MenuItem>,
            <MenuItem key="cancel" disabled={!canCancel} onClick={handleCancelClicked}>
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
    };

    toolbarProps.buttons = buttons();
    toolbarProps.menuItems = menuItems();
    toolbarProps.onClick = null;
    return <BugToolbarWrapper {...toolbarProps} />;
}
