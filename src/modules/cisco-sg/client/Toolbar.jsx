import BugApiButton from "@core/BugApiButton";
import BugToolbarWrapper from "@core/BugToolbarWrapper";
import { useApiPoller } from "@hooks/ApiPoller";
import LaunchIcon from "@mui/icons-material/Launch";
import SaveIcon from "@mui/icons-material/Save";
import { Divider, ListItemIcon, ListItemText, MenuItem } from "@mui/material";
import AxiosCommand from "@utils/AxiosCommand";
import { useAlert } from "@utils/Snackbar";
import { useSelector } from "react-redux";

export default function Toolbar({ panelId, ...props }) {
    const sendAlert = useAlert();
    const panelConfig = useSelector((state) => state.panelConfig);
    const panel = useSelector((state) => state.panel);
    const readOnly = panel.data?._status?.some(({ key }) => key === "sg200ReadOnly");

    const pending = useApiPoller({
        url: readOnly ? null : `/container/${panelId}/pending/`,
        interval: 1000,
    });

    const isPending = pending.status === "success" && pending.data;
    const hasCritical = panel.data._status && panel.data._status.filter((x) => x.type === "critical").length > 0;

    const handleLaunchClicked = async (event, item) => {
        if (panelConfig?.data?.address) {
            const url = `http://${panelConfig.data.address}`;
            const newWindow = window.open(url, "_blank", "noopener,noreferrer");
            if (newWindow) newWindow.opener = null;
        }
    };

    const handleSave = async (event, item) => {
        sendAlert("Saving device config ... please wait", {
            variant: "info",
        });
        if (await AxiosCommand(`/container/${panelId}/device/save`)) {
            sendAlert("Saved device config", {
                broadcast: "true",
                variant: "success",
            });
        } else {
            sendAlert("Failed to save device config", {
                variant: "error",
            });
        }
    };

    let toolbarProps = { ...props };

    const buttons = () => (
        <>
            <BugApiButton
                disabled={!isPending || hasCritical}
                variant="outlined"
                color={isPending ? "warning" : "primary"}
                onClick={handleSave}
                timeout={20000}
                icon={<SaveIcon />}
            >
                Save
            </BugApiButton>
        </>
    );

    const menuItems = () => {
        const launch = (
            <MenuItem key="launch" onClick={handleLaunchClicked}>
                <ListItemIcon>
                    <LaunchIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="Launch device webpage" />
            </MenuItem>
        );
        if (readOnly) {
            return [launch];
        }
        return [
            <MenuItem key="save" disabled={!isPending} onClick={handleSave}>
                <ListItemIcon>
                    <SaveIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="Save Changes" />
            </MenuItem>,
            <Divider key="divider" />,
            launch,
        ];
    };

    toolbarProps["buttons"] = readOnly ? null : buttons();
    toolbarProps["menuItems"] = menuItems();
    toolbarProps["onClick"] = null;
    return <BugToolbarWrapper {...toolbarProps} />;
}
