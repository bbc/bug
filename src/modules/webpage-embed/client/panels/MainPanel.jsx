import BugLoading from "@core/BugLoading";
import { usePanelToolbarEvent } from "@hooks/PanelToolbarEvent";
import { Box } from "@mui/material";
import { useState } from "react";
import { useSelector } from "react-redux";
import moduleDefinition from "../../module.json";

export default function MainPanel({ panelId }) {
    const panelConfig = useSelector((state) => state.panelConfig);
    const [key, setKey] = useState(0);

    usePanelToolbarEvent("reload", () => {
        setKey((prevKey) => prevKey + 1);
    });

    if (panelConfig.status === "loading") {
        return <BugLoading />;
    }

    if (panelConfig.status !== "success") {
        return null;
    }

    return (
        <Box sx={{ height: "100%", width: "100%" }}>
            <iframe
                key={key}
                src={panelConfig.data.url}
                width="100%"
                height="100%"
                title="Embedded Content"
                style={{
                    border: "none",
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: panelConfig.data.backgroundColor ?? moduleDefinition.defaultconfig.backgroundColor,
                }}
                loading="lazy"
            />
        </Box>
    );
}
