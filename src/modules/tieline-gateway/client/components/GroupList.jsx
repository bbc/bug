import BugLoading from "@core/BugLoading";
import BugNoData from "@core/BugNoData";
import { useApiPoller } from "@hooks/ApiPoller";
import { useForceRefresh } from "@hooks/ForceRefresh";
import { Grid } from "@mui/material";
import AxiosPut from "@utils/AxiosPut";
import { useAlert } from "@utils/Snackbar";
import React from "react";
import { useSelector } from "react-redux";
import Group from "./Group";

export default function GroupList({ panelId }) {
    const sendAlert = useAlert();
    const panelConfig = useSelector((state) => state.panelConfig);
    const [pendingProtection, setPendingProtection] = React.useState(null);
    const [savingProtection, setSavingProtection] = React.useState(false);
    const [forceRefresh, doForceRefresh] = useForceRefresh();
    const configuredProtection = panelConfig.data?.protectedGroups ?? [];
    const protectedGroups = pendingProtection ?? configuredProtection;

    const loadedProgram = useApiPoller({
        url: `/container/${panelId}/program/loaded`,
        interval: 1000,
        forceRefresh: forceRefresh,
    });

    React.useEffect(() => {
        if (pendingProtection && JSON.stringify(pendingProtection) === JSON.stringify(configuredProtection)) {
            setPendingProtection(null);
        }
    }, [pendingProtection, configuredProtection]);

    if (loadedProgram.status === "idle" || loadedProgram.status === "loading") {
        return <BugLoading height="30vh" />;
    }
    if (loadedProgram.status === "success" && !loadedProgram.data) {
        return (
            <BugNoData
                title="No connections found"
                message="Click to edit panel configuration"
                showConfigButton={true}
            />
        );
    }

    const handleChange = async (groupId, connectionId, valueArray) => {
        if (
            panelConfig.status !== "success" ||
            savingProtection ||
            pendingProtection !== null ||
            protectedGroups.some((item) => item.programHandle === loadedProgram.data.handle && item.groupId === groupId)
        ) {
            return;
        }
        const url = `/container/${panelId}/destination/${[
            encodeURIComponent(loadedProgram.data.handle),
            encodeURIComponent(groupId),
            encodeURIComponent(connectionId),
        ].join("/")}`;
        const result = await AxiosPut(url, valueArray);
        if (result) {
            doForceRefresh();
            sendAlert(`Successfully updated device config`, { variant: "success" });
        } else {
            sendAlert(`Failed to update device config`, { variant: "error" });
        }
    };

    const handleAutoReconnect = async (groupId, connectionId, enabled) => {
        if (
            panelConfig.status !== "success" ||
            savingProtection ||
            pendingProtection !== null ||
            protectedGroups.some((item) => item.programHandle === loadedProgram.data.handle && item.groupId === groupId)
        ) {
            return;
        }
        const url = `/container/${panelId}/connection/${[
            encodeURIComponent(loadedProgram.data.handle),
            encodeURIComponent(groupId),
            encodeURIComponent(connectionId),
        ].join("/")}/auto-reconnect`;
        const result = await AxiosPut(url, { enabled });
        if (!result) {
            sendAlert("Failed to update auto-reconnect", { variant: "error" });
            return;
        }
        doForceRefresh();
    };

    const handleProtection = async (programHandle, groupId, protect) => {
        const remaining = protectedGroups.filter(
            (item) => item.programHandle !== programHandle || item.groupId !== groupId
        );
        const updated = protect ? [...remaining, { programHandle, groupId }] : remaining;
        setPendingProtection(updated);
        setSavingProtection(true);
        try {
            const response = await AxiosPut(
                `/api/panelconfig/${panelId}`,
                { protectedGroups: updated },
                { includeResponse: true }
            );
            if (!response?.data) {
                setPendingProtection(null);
                sendAlert("Failed to update stream protection", { variant: "error" });
            } else if (response.delivery === "pending") {
                sendAlert("Stream protection saved, but delivery to the panel is pending", { variant: "warning" });
            } else {
                sendAlert(protect ? "Stream protected" : "Stream unprotected", { variant: "success" });
            }
        } finally {
            setSavingProtection(false);
        }
    };

    const anyStreamConnected = loadedProgram.data.groups?.some((group) => group._anyconnected);

    return (
        <Grid
            spacing={1}
            container
            sx={{
                backgroundColor: "background.default",
                padding: "0px",
                paddingLeft: "4px",
                "&.MuiGrid-root>.MuiGrid-item": {
                    paddingLeft: "4px",
                    paddingTop: "4px",
                },
                "& .MuiCardContent-root": {
                    paddingLeft: 0,
                },
            }}
        >
            {loadedProgram.data.groups?.map((group) => (
                <Group
                    group={group}
                    key={group.id}
                    panelId={panelId}
                    programHandle={loadedProgram.data.handle}
                    anyStreamConnected={anyStreamConnected}
                    protectedGroup={protectedGroups.some(
                        (item) => item.programHandle === loadedProgram.data.handle && item.groupId === group.id
                    )}
                    protectionBusy={savingProtection || pendingProtection !== null}
                    onProtect={handleProtection}
                    onChange={handleChange}
                    onAutoReconnect={handleAutoReconnect}
                    onRefresh={doForceRefresh}
                />
            ))}
        </Grid>
    );
}
