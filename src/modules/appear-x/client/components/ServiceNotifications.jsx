import { useApiPoller } from "@hooks/ApiPoller";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { Alert, Box, IconButton, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useState } from "react";
import { useSelector } from "react-redux";

const protectionMessage = "This service is protected. Unprotect it in the service list to make changes.";

function ServiceNotice({ label, color, children }) {
    return (
        <Box
            component="section"
            aria-label={label}
            sx={{
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                gap: 1,
                border: 1,
                borderColor: `${color}.main`,
                borderRadius: 1,
                backgroundColor: (theme) => alpha(theme.palette[color].main, 0.12),
                padding: "4px 8px",
                minHeight: 44,
                minWidth: 0,
            }}
        >
            {children}
        </Box>
    );
}

export function ServiceProtectionNotice({ serviceId }) {
    const isProtected = useSelector((state) => state.panelConfig?.data?.protectedServices?.includes(serviceId));
    if (!isProtected) return null;

    return (
        <ServiceNotice label="Service protection" color="info">
            <Tooltip title={protectionMessage}>
                <Typography variant="body2" noWrap tabIndex={0} sx={{ flex: 1, minWidth: 0 }}>
                    {protectionMessage}
                </Typography>
            </Tooltip>
        </ServiceNotice>
    );
}

const severityGroup = (severity) => {
    if (severity === "CRITICAL") return "error";
    if (severity === "MAJOR" || severity === "WARNING") return "warning";
    return "info";
};

export default function ServiceNotifications({ panelId, serviceId, type }) {
    const [selectedId, setSelectedId] = useState(null);
    const result = useApiPoller({
        url: `/container/${encodeURIComponent(panelId)}/mpeg${type}service`,
        interval: 5000,
    });

    if (result.status === "idle" || result.status === "loading") return null;

    const service = Array.isArray(result.data) ? result.data.find((item) => item.id === serviceId) : null;
    if (result.status !== "success" || !Array.isArray(service?.alarms)) {
        return <Alert severity="warning">Service notifications unavailable.</Alert>;
    }

    const alarms = [...service.alarms].sort(
        (a, b) =>
            ["error", "warning", "info"].indexOf(severityGroup(a.severity)) -
            ["error", "warning", "info"].indexOf(severityGroup(b.severity))
    );
    if (!alarms.length) return null;

    const selectedIndex = alarms.findIndex((alarm) => alarm.id === selectedId);
    const index = selectedIndex < 0 ? 0 : selectedIndex;
    const alarm = alarms[index];
    const color = severityGroup(alarm.severity) === "info" ? "info" : "warning";
    const description = [alarm.name, alarm.message].filter(Boolean).join(": ") || "Notification";

    return (
        <ServiceNotice label="Service notifications" color={color}>
            {[
                { group: "error", label: "critical" },
                { group: "warning", label: "warning" },
                { group: "info", label: "informational" },
            ].map(({ group, label }) => {
                const count = alarms.filter((item) => severityGroup(item.severity) === group).length;
                if (!count) return null;
                const badgeColor = group === "info" ? "info" : "warning";
                return (
                    <Tooltip key={group} title={`${count} ${label} ${count === 1 ? "notification" : "notifications"}`}>
                        <Box
                            role="img"
                            aria-label={`${count} ${label} ${count === 1 ? "notification" : "notifications"}`}
                            sx={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                                minWidth: 28,
                                height: 28,
                                paddingX: 0.5,
                                borderRadius: "50%",
                                backgroundColor: `${badgeColor}.main`,
                                color: `${badgeColor}.contrastText`,
                            }}
                        >
                            {count}
                        </Box>
                    </Tooltip>
                );
            })}
            <Tooltip title={description}>
                <Typography variant="body2" noWrap tabIndex={0} aria-live="polite" sx={{ flex: 1, minWidth: 0 }}>
                    {description}
                </Typography>
            </Tooltip>
            <Typography
                variant="body2"
                sx={{ flexShrink: 0 }}
                aria-label={`Notification ${index + 1} of ${alarms.length}`}
            >
                {index + 1} / {alarms.length}
            </Typography>
            <IconButton
                size="small"
                aria-label="Previous notification"
                disabled={index === 0}
                onClick={() => setSelectedId(alarms[index - 1].id)}
            >
                <ChevronLeftIcon />
            </IconButton>
            <IconButton
                size="small"
                aria-label="Next notification"
                disabled={index === alarms.length - 1}
                onClick={() => setSelectedId(alarms[index + 1].id)}
            >
                <ChevronRightIcon />
            </IconButton>
        </ServiceNotice>
    );
}
