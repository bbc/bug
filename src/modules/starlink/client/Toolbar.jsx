import React from "react";
import BugToolbarWrapper from "@core/BugToolbarWrapper";
import { usePanelStatus } from "@hooks/PanelStatus";
import { useAlert } from "@utils/Snackbar";
import { useSelector } from "react-redux";
import AxiosCommand from "@utils/AxiosCommand";
import PowerSettingsNewIcon from "@mui/icons-material/PowerSettingsNew";
import OpenInFullIcon from '@mui/icons-material/OpenInFull';
import CloseIcon from '@mui/icons-material/Close';
import { ListItemIcon, ListItemText, MenuItem } from "@mui/material";

export default function Toolbar({ panelId, ...props }) {
    const toolbarProps = { ...props };
    const [isStowed, setIsStowed] = React.useState(false);
    const panelStatus = usePanelStatus();
    const panelConfig = useSelector((state) => state.panelConfig);
    const sendAlert = useAlert(props?.panelId);

    toolbarProps["onClick"] = null;

    const handleReboot = async (event) => {
        sendAlert(`Rebooting ${panelConfig.data.title}, please wait ...`, { broadcast: "true", variant: "info" });
        if (await AxiosCommand(`/container/${panelId}/dish/reboot`)) {
            sendAlert(`Restarted ${panelConfig.data.title}`, { broadcast: "true", variant: "success" });
        } else {
            sendAlert(`Failed to reboot ${panelConfig.data.title}`, { variant: "error" });
        }
    };

    const handleStow = async (event) => {
        sendAlert(`Stowing ${panelConfig.data.title}, please wait ...`, { broadcast: "true", variant: "warning" });
        if (await AxiosCommand(`/container/${panelId}/dish/stow`)) {
            sendAlert(`Stowed ${panelConfig.data.title}`, { broadcast: "true", variant: "success" });        setIsStowed(true);
            setIsStowed(true);
        } else {
            sendAlert(`Failed to stow ${panelConfig.data.title}`, { variant: "error" });
        }
    }

    const handleDeploy = async (event) => {
        sendAlert(`Deploying ${panelConfig.data.title}, please wait ...`, { broadcast: "true", variant: "warning" });
        if (await AxiosCommand(`/container/${panelId}/dish/stow`)) {
            sendAlert(`Deployed ${panelConfig.data.title}`, { broadcast: "true", variant: "success" });
            setIsStowed(false);
        } else {
            sendAlert(`Failed to deploy ${panelConfig.data.title}`, { variant: "error" });
        }
    }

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
        <MenuItem onClick={()=>{isStowed ? handleDeploy() : handleStow()}} key="stow">
            <ListItemIcon>
                { isStowed ?<OpenInFullIcon fontSize="small" /> : <CloseIcon fontSize="small" />}
            </ListItemIcon>
            <ListItemText primary={isStowed ? "Deploy Dish" : "Stow Dish"} />
        </MenuItem>,
    ];

    toolbarProps["buttons"] = panelStatus.hasCritical ? null : buttons();
    toolbarProps["menuItems"] = menuItems();
    toolbarProps["onClick"] = null;
    return <BugToolbarWrapper {...toolbarProps} />;
}
