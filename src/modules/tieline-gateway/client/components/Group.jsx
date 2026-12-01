import BugApiButton from "@core/BugApiButton";
import BugCard from "@core/BugCard";
import LinkIcon from "@mui/icons-material/Link";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PollIcon from "@mui/icons-material/Poll";
import { Box, CardContent, CardHeader, Grid, IconButton, Menu, MenuItem, Tab, Tabs } from "@mui/material";
import AxiosCommand from "@utils/AxiosCommand";
import { useAlert } from "@utils/Snackbar";
import React from "react";
import { useSelector } from "react-redux";
import GroupRx from "./GroupRx";
import GroupStats from "./GroupStats";
import GroupTx from "./GroupTx";
import stateColor from "./stateColor";

export default function Group({ group, panelId, onChange }) {
    const [tabIndex, setTabIndex] = React.useState(0);
    const [menuAnchor, setMenuAnchor] = React.useState(null);
    const [commandPending, setCommandPending] = React.useState(false);
    const panelConfig = useSelector((state) => state.panelConfig);
    const showAdvanced = panelConfig && panelConfig.data.showAdvanced;
    const sendAlert = useAlert();
    const selectedConnection = group.connections.find((connection) => connection.index === tabIndex);
    const validTx = selectedConnection?.direction === "outbound" && Boolean(selectedConnection.id);

    const handleCommand = async (target, action, id) => {
        setMenuAnchor(null);
        setCommandPending(true);
        sendAlert(`Requested ${action === "connect" ? "connection" : "disconnection"}`, { variant: "info" });
        try {
            const result = await AxiosCommand(`/container/${panelId}/${target}/${action}/${encodeURIComponent(id)}`);
            if (!result) {
                sendAlert(`Failed to request ${action === "connect" ? "connection" : "disconnection"}`, {
                    variant: "error",
                });
            }
        } finally {
            setCommandPending(false);
        }
    };

    const handleTabChange = (event, newIndex) => {
        setTabIndex(newIndex);
    };

    const renderConnection = () => {
        const connection = selectedConnection;
        if (!connection) {
            return null;
        }
        if (connection.direction === "outbound") {
            return (
                <GroupTx
                    group={group}
                    onChange={onChange}
                    connection={connection}
                    panelId={panelId}
                    showAdvanced={showAdvanced}
                    panelConfig={panelConfig}
                    connectionIndex={connection._connectionIndex}
                />
            );
        }
        return (
            <GroupRx
                group={group}
                onChange={onChange}
                connection={connection}
                panelId={panelId}
                showAdvanced={showAdvanced}
                panelConfig={panelConfig}
            />
        );
    };

    const groupStateColor = stateColor({
        state: group.connections[tabIndex]?.state,
        txValue: group.connections[tabIndex]?.remoteLinkQuality,
        rxValue: group.connections[tabIndex]?.localLinkQuality,
    });

    const groupStateIndicatorColor =
        tabIndex === "stats"
            ? "text.action"
            : stateColor({
                  state: group.connections[tabIndex]?.state,
                  txValue: group.connections[tabIndex]?.remoteLinkQuality,
                  rxValue: group.connections[tabIndex]?.localLinkQuality,
                  idleColor: "action",
              });

    let borderColor = "transparent";
    if (group.connections[tabIndex]?.state && group.connections[tabIndex]?.state !== "Idle") {
        borderColor = groupStateColor;
    }

    return (
        <Grid key={group.id} size={{ xxl: 4, lg: 6, xs: 12 }}>
            <BugCard fullHeight>
                <CardHeader
                    action={
                        <Box sx={{ display: "flex", gap: "8px", alignItems: "center" }}>
                            {group.connections.length > 1 && !group._anyconnected && !group._anyconnecting && (
                                <BugApiButton
                                    onClick={() => handleCommand("group", "connect", group.id)}
                                    variant="outlined"
                                    color="success"
                                    disabled={commandPending}
                                >
                                    Connect All
                                </BugApiButton>
                            )}
                            {(group._anyconnected || group._anyconnecting) && (
                                <BugApiButton
                                    onClick={() => handleCommand("group", "disconnect", group.id)}
                                    variant="outlined"
                                    color="error"
                                    disabled={commandPending}
                                >
                                    Disconnect All
                                </BugApiButton>
                            )}
                            <IconButton
                                aria-label="Stream actions"
                                aria-haspopup="menu"
                                aria-expanded={Boolean(menuAnchor)}
                                onClick={(event) => setMenuAnchor(event.currentTarget)}
                            >
                                <MoreVertIcon />
                            </IconButton>
                            <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
                                <MenuItem
                                    disabled={
                                        commandPending ||
                                        !group.connections.some(
                                            (connection) => connection.direction === "outbound" && connection.id
                                        ) ||
                                        group._anyconnected ||
                                        group._anyconnecting
                                    }
                                    onClick={() => handleCommand("group", "connect", group.id)}
                                >
                                    Connect All
                                </MenuItem>
                                <MenuItem
                                    disabled={
                                        commandPending ||
                                        !validTx ||
                                        selectedConnection?._connected ||
                                        selectedConnection?._connecting
                                    }
                                    onClick={() => handleCommand("connection", "connect", selectedConnection.id)}
                                >
                                    Connect
                                </MenuItem>
                                <MenuItem
                                    disabled={
                                        commandPending ||
                                        !validTx ||
                                        (!selectedConnection?._connected && !selectedConnection?._connecting)
                                    }
                                    onClick={() => handleCommand("connection", "disconnect", selectedConnection.id)}
                                >
                                    Disconnect
                                </MenuItem>
                                <MenuItem
                                    disabled={commandPending || (!group._anyconnected && !group._anyconnecting)}
                                    onClick={() => handleCommand("group", "disconnect", group.id)}
                                >
                                    Disconnect All
                                </MenuItem>
                            </Menu>
                        </Box>
                    }
                    sx={{
                        borderBottomWidth: "1px",
                        borderBottomStyle: "solid",
                        borderBottomColor: "border.light",
                        height: "68px",
                    }}
                    title={group["_title"]}
                ></CardHeader>
                <CardContent
                    sx={{
                        padding: 0,
                        paddingLeft: "4px",
                        "&:last-child": {
                            paddingBottom: 0,
                        },
                        height: "100%",
                        display: "flex",
                        flexDirection: "column",
                    }}
                >
                    <Tabs
                        value={tabIndex}
                        textColor="primary"
                        onChange={handleTabChange}
                        sx={{
                            minHeight: 0,
                            height: "56px",
                            borderBottomWidth: "1px",
                            borderBottomStyle: "solid",
                            borderBottomColor: "border.light",
                            "& .MuiTabs-indicator": {
                                backgroundColor: groupStateIndicatorColor,
                            },
                            "& .MuiTab-labelIcon": {
                                minHeight: "auto",
                            },
                        }}
                    >
                        {group.connections.map((connection, index) => {
                            const connectionColor = stateColor({
                                state: group.connections[index]?.state,
                                txValue: group.connections[index]?.remoteLinkQuality,
                                rxValue: group.connections[index]?.localLinkQuality,
                            });
                            const selectedConnectionColor = stateColor({
                                state: group.connections[index]?.state,
                                txValue: group.connections[index]?.remoteLinkQuality,
                                rxValue: group.connections[index]?.localLinkQuality,
                                idleColor: "action",
                            });
                            return (
                                <Tab
                                    label={connection._tabName}
                                    key={index}
                                    sx={{
                                        color: connectionColor,
                                        "&.Mui-selected": {
                                            color: selectedConnectionColor,
                                        },
                                        "& .MuiTab-iconWrapper": {},
                                    }}
                                    icon={<LinkIcon />}
                                    iconPosition="start"
                                />
                            );
                        })}
                        <Tab
                            sx={{
                                "&.Mui-selected": {
                                    color: "text.action",
                                },
                                color: "text.secondary",
                            }}
                            label="Stats"
                            value="stats"
                            icon={<PollIcon />}
                            iconPosition="start"
                        />
                    </Tabs>
                    <Box
                        sx={{
                            borderLeft: `4px solid ${borderColor}`,
                            borderRight: `4px solid ${borderColor}`,
                            flexGrow: 1,
                        }}
                    >
                        {tabIndex !== "stats" && renderConnection()}
                        {tabIndex === "stats" && <GroupStats group={group} panelId={panelId} />}
                    </Box>
                </CardContent>
            </BugCard>
        </Grid>
    );
}
