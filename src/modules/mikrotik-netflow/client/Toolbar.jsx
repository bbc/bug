import BugToolbarWrapper from "@core/BugToolbarWrapper";
import { usePanelStatus } from "@hooks/PanelStatus";
import InputIcon from "@mui/icons-material/Input";
import { useSelector } from "react-redux";
import { Tooltip, Chip } from "@mui/material";

export default function Toolbar({ panelId, ...props }) {
    const toolbarProps = { ...props };
    const panelStatus = usePanelStatus();
    const panelConfig = useSelector((state) => state.panelConfig);

    toolbarProps["onClick"] = null;

    if (!panelStatus) {
        return null;
    }

    const getPort = () => {
        return panelConfig.data.exposedPorts
            .map((item) => {
                return item.split(":")[0];
            })
            .join(",");
    };

    const buttons = () => (
        <>
            <Tooltip title={`Netflow v9 listening on UDP port ${getPort()}`}>
                <Chip
                    sx={{ paddingTop: 2.4, paddingBottom: 2.4, paddingLeft: 1, paddingRight: 0.6, margin: 0 }}
                    variant="filled"
                    icon={<InputIcon />}
                    label={`PORT ${getPort()}`}
                />
            </Tooltip>
        </>
    );

    const menuItems = () => {};

    toolbarProps["buttons"] = panelStatus.hasCritical ? null : buttons();
    toolbarProps["menuItems"] = menuItems();
    toolbarProps["onClick"] = null;
    return <BugToolbarWrapper {...toolbarProps} />;
}
