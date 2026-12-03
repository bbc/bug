import ArrowLeftIcon from "@mui/icons-material/ArrowLeft";
import ArrowRightIcon from "@mui/icons-material/ArrowRight";
import { Box, IconButton } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import React from "react";

// Canonical status order
const statusOrder = ["critical", "error", "warning", "info", "success", "default"];
const statusRank = statusOrder.reduce((acc, type, index) => {
    acc[type] = index;
    return acc;
}, {});

export default function BugTileStatus({ statusItems }) {
    const [statusIndex, setStatusIndex] = React.useState(0);
    const theme = useTheme();

    const stateColors = {
        success: [theme.palette.success.main, theme.palette.getContrastText(theme.palette.success.main)],
        warning: [theme.palette.warning.main, theme.palette.getContrastText(theme.palette.warning.main)],
        error: [theme.palette.error.main, theme.palette.getContrastText(theme.palette.error.main)],
        critical: [theme.palette.error.main, theme.palette.getContrastText(theme.palette.error.main)],
        info: [theme.palette.info.main, theme.palette.getContrastText(theme.palette.info.main)],
        default: [theme.palette.background.accent, theme.palette.text.primary],
    };

    // Sort statusItems by priority
    const sortedStatusItems = React.useMemo(() => {
        if (!Array.isArray(statusItems)) return [];
        return [...statusItems].sort((a, b) => {
            const rankA = statusRank[a?.type] ?? statusRank.default;
            const rankB = statusRank[b?.type] ?? statusRank.default;
            return rankA - rankB;
        });
    }, [statusItems]);

    // Reset index if out of bounds
    React.useEffect(() => {
        if (statusIndex >= sortedStatusItems.length) {
            setStatusIndex(0);
        }
    }, [sortedStatusItems, statusIndex]);

    const currentStatusItem = sortedStatusItems[statusIndex];
    const type = stateColors[currentStatusItem?.type] ? currentStatusItem?.type : "warning";

    if (!stateColors[currentStatusItem?.type]) {
        console.warn(`BugStatusItem: Unknown status type: ${currentStatusItem?.type}`);
    }

    return (
        <Box
            sx={{
                backgroundColor: stateColors[type][0] || "#1a1a1a",
                color: stateColors[type][1] || "#ffffff",
                borderTop: `1px solid ${theme.palette.divider}`,
            }}
        >
            <Box
                sx={{
                    display: "flex",
                    flexDirection: "row",
                    width: "100%",
                    paddingLeft: "14px",
                    justifyContent: "space-between",
                    alignItems: "center",
                }}
            >
                <Box
                    sx={{
                        marginTop: "14px",
                        marginBottom: "14px",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                    }}
                >
                    {Array.isArray(currentStatusItem?.message)
                        ? currentStatusItem.message[0]
                        : currentStatusItem?.message}
                </Box>

                <Box sx={{ whiteSpace: "nowrap" }}>
                    <IconButton
                        disabled={sortedStatusItems.length === 0 || statusIndex === 0}
                        onClick={(event) => {
                            event.stopPropagation();
                            event.preventDefault();
                            if (statusIndex > 0) setStatusIndex(statusIndex - 1);
                        }}
                    >
                        <ArrowLeftIcon />
                    </IconButton>
                    <IconButton
                        disabled={sortedStatusItems.length === 0 || statusIndex === sortedStatusItems.length - 1}
                        onClick={(event) => {
                            event.stopPropagation();
                            event.preventDefault();
                            if (statusIndex < sortedStatusItems.length - 1) setStatusIndex(statusIndex + 1);
                        }}
                    >
                        <ArrowRightIcon />
                    </IconButton>
                </Box>
            </Box>
        </Box>
    );
}
