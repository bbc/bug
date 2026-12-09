import BugAlert from "@components/BugAlert";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { Box, Grid, IconButton, Typography } from "@mui/material";
import { useEffect, useState } from "react";

export default function PanelCritical({ panel }) {
    const [selectedKey, setSelectedKey] = useState(null);
    const criticalItems = panel._status.filter((item) => item.type === "critical");
    const selectedIndex = Math.max(0, criticalItems.findIndex((item) => item.key === selectedKey));
    const selectedItem = criticalItems[selectedIndex];

    useEffect(() => {
        if (selectedKey !== null && !panel._status.some((item) => item.type === "critical" && item.key === selectedKey)) {
            setSelectedKey(null);
        }
    }, [panel._status, selectedKey]);

    return (
        <Grid
            container
            spacing={0}
            sx={{
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                marginTop: "16px",
            }}
        >
            {selectedItem && (
                <BugAlert
                    key={selectedItem.key}
                    type="critical"
                    message={selectedItem.message}
                    flags={selectedItem.flags}
                    panel={panel}
                />
            )}
            {criticalItems.length > 1 && (
                <Box sx={{ display: "flex", alignItems: "center" }}>
                    <IconButton
                        aria-label="Previous critical error"
                        disabled={selectedIndex === 0}
                        onClick={() => setSelectedKey(criticalItems[selectedIndex - 1].key)}
                    >
                        <ChevronLeftIcon />
                    </IconButton>
                    <Typography aria-live="polite">
                        {selectedIndex + 1} / {criticalItems.length}
                    </Typography>
                    <IconButton
                        aria-label="Next critical error"
                        disabled={selectedIndex === criticalItems.length - 1}
                        onClick={() => setSelectedKey(criticalItems[selectedIndex + 1].key)}
                    >
                        <ChevronRightIcon />
                    </IconButton>
                </Box>
            )}
        </Grid>
    );
}
