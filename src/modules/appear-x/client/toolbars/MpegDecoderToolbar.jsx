import BugToolbarWrapper from "@core/BugToolbarWrapper";
import CheckIcon from "@mui/icons-material/Check";
import LaunchIcon from "@mui/icons-material/Launch";
import SaveIcon from "@mui/icons-material/Save";
import UndoIcon from "@mui/icons-material/Undo";
import { Button, Divider, ListItemIcon, ListItemText, MenuItem } from "@mui/material";
import AxiosPut from "@utils/AxiosPut";
import { useAlert } from "@utils/Snackbar";
import { useSelector } from "react-redux";

export default function MpegDecoderToolbar({ panelId, ...props }) {
    const sendAlert = useAlert();
    const panelConfig = useSelector((state) => state.panelConfig);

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
            <Button disabled variant="outlined" startIcon={<SaveIcon />}>
                Save
            </Button>
            <Button disabled variant="outlined">
                Cancel
            </Button>
        </>
    );

    const menuItems = [
        <Divider key="divider1" />,
        <MenuItem key="save" disabled>
            <ListItemIcon>
                <SaveIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Save Changes" />
        </MenuItem>,
        <MenuItem key="cancel" disabled>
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
