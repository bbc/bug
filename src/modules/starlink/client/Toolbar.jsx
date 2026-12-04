import React from "react";
import BugToolbarWrapper from "@core/BugToolbarWrapper";
import { usePanelStatus } from "@hooks/PanelStatus";
import { useAlert } from "@utils/Snackbar";
import { useSelector } from "react-redux";
import AxiosCommand from "@utils/AxiosCommand";
import PowerSettingsNewIcon from "@mui/icons-material/PowerSettingsNew";
import { ListItemIcon, ListItemText, MenuItem } from "@mui/material";

export default function Toolbar({ panelId, ...props }) {
    const toolbarProps = { ...props };
    const panelStatus = usePanelStatus();
    const panelConfig = useSelector((state) => state.panelConfig);
    const sendAlert = useAlert(props?.panelId);

    toolbarProps["onClick"] = null;

    const handleReboot = async (event) => {
        console.log(panelConfig);
        sendAlert(`Rebooting ${panelConfig.data.title}, please wait ...`, { broadcast: "true", variant: "info" });
        if (await AxiosCommand(`/container/${panelId}/dish/reboot`)) {
            sendAlert(`Restarted ${panelConfig.data.title}`, { broadcast: "true", variant: "success" });
        } else {
            sendAlert(`Failed to reboot ${panelConfig.data.title}`, { variant: "error" });
        }
    };
    if (!panelStatus) {
        return null;
    }

    const buttons = () => {};
    const menuItems = () => [
        <MenuItem onClick={handleReboot} key="reboot">
            <ListItemIcon>
                <PowerSettingsNewIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Reboot Dish" />
        </MenuItem>,
    ];

    toolbarProps["buttons"] = panelStatus.hasCritical ? null : buttons();
    toolbarProps["menuItems"] = menuItems();
    toolbarProps["onClick"] = null;
    return <BugToolbarWrapper {...toolbarProps} />;
}
