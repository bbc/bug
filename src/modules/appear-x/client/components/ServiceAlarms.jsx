import PanelStatus from "@components/panels/PanelStatus";
import BugPowerIcon from "@core/BugPowerIcon";
import { Box, IconButton, Popover, Tooltip } from "@mui/material";
import { useState } from "react";

export default function ServiceAlarms({ alarms, active, enabled }) {
    const [anchor, setAnchor] = useState(null);
    if (!alarms?.length) {
        const status = enabled === false ? "Disabled" : active ? "Healthy" : "Not healthy";
        return (
            <Tooltip title={status}>
                <Box
                    role="img"
                    aria-label={status}
                >
                    <BugPowerIcon
                        disabled={enabled === false}
                        activeColor={active ? "success.main" : "error.main"}
                    />
                </Box>
            </Tooltip>
        );
    }

    const warning = alarms.some((alarm) => ["WARNING", "MAJOR", "CRITICAL"].includes(alarm.severity));
    const color = warning ? "warning" : "info";
    return (
        <>
            <IconButton
                aria-label={`${alarms.length} service ${alarms.length === 1 ? "notification" : "notifications"}`}
                aria-haspopup="true"
                aria-expanded={Boolean(anchor)}
                sx={{
                    width: 32,
                    height: 32,
                    fontSize: "0.875rem",
                    backgroundColor: `${color}.main`,
                    color: `${color}.contrastText`,
                    "&:hover": { backgroundColor: `${color}.dark` },
                }}
                onClick={(event) => {
                    event.stopPropagation();
                    setAnchor(event.currentTarget);
                }}
                onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") event.stopPropagation();
                }}
            >
                {alarms.length > 99 ? "99+" : alarms.length}
            </IconButton>
            <Popover
                open={Boolean(anchor)}
                anchorEl={anchor}
                onClose={(event) => {
                    event.stopPropagation();
                    setAnchor(null);
                }}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") event.stopPropagation();
                }}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
                transformOrigin={{ vertical: "top", horizontal: "center" }}
            >
                <Box sx={{ maxWidth: "32rem" }}>
                    <PanelStatus
                        statusItems={alarms.map((alarm) => ({
                            key: alarm.id,
                            title: alarm.name,
                            message: alarm.message,
                            type: ["WARNING", "MAJOR", "CRITICAL"].includes(alarm.severity) ? "warning" : "info",
                        }))}
                    />
                </Box>
            </Popover>
        </>
    );
}
