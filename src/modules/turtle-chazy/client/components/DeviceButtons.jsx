import BugLoading from "@core/BugLoading";
import { Box } from "@mui/material";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DeviceButton from "./DeviceButton";
export default function DeviceButtons({
    panelId,
    editMode = false,
    groupType,
    buttons,
    onChange,
    destinationGroup = "",
    sourceGroup = "",
}) {
    const navigate = useNavigate();
    const [localButtons, setLocalButtons] = useState(null);

    useEffect(() => {
        setLocalButtons(buttons.data.devices);
    }, [buttons]);

    const handleDeviceButtonClicked = (groupName) => {
        const actionText = editMode ? "edit" : "route";
        const searchParams = new URLSearchParams();

        if (groupType === "source") {
            searchParams.set("sourceGroup", groupName);
            searchParams.set("destinationGroup", destinationGroup);
        } else {
            searchParams.set("sourceGroup", sourceGroup || "-");
            searchParams.set("destinationGroup", groupName);
        }

        navigate(`/panel/${panelId}/${actionText}?${searchParams.toString()}`);
    };

    const DeviceButtons = () => (
        <>
            {localButtons.map((group) => (
                <DeviceButton
                    key={group.index}
                    group={group}
                    editMode={editMode}
                    onClick={() => handleDeviceButtonClicked(group.label)}
                    panelId={panelId}
                    groupType={groupType}
                    onChange={onChange}
                />
            ))}
        </>
    );

    if (!localButtons) {
        return <BugLoading />;
    }

    return (
        <Box
            sx={{
                whiteSpace: "nowrap",
            }}
        >
            <DeviceButtons />
        </Box>
    );
}
