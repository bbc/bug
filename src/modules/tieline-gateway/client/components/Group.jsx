import BugApiButton from "@core/BugApiButton";
import BugCard from "@core/BugCard";
import { useBugCustomDialog } from "@core/BugCustomDialog";
import CheckIcon from "@mui/icons-material/Check";
import EditIcon from "@mui/icons-material/Edit";
import LinkIcon from "@mui/icons-material/Link";
import LinkOffIcon from "@mui/icons-material/LinkOff";
import LockIcon from "@mui/icons-material/Lock";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PollIcon from "@mui/icons-material/Poll";
import {
    Box,
    CardContent,
    CardHeader,
    Divider,
    Grid,
    IconButton,
    ListItemIcon,
    Menu,
    MenuItem,
    Tab,
    Tabs,
} from "@mui/material";
import AxiosCommand from "@utils/AxiosCommand";
import { useAlert } from "@utils/Snackbar";
import React from "react";
import { useSelector } from "react-redux";
import GroupRenameDialog from "./GroupRenameDialog";
import GroupRx from "./GroupRx";
import GroupStats from "./GroupStats";
import GroupTx from "./GroupTx";
import stateColor from "./stateColor";

export default function Group({
    group,
    panelId,
    programHandle,
    anyStreamConnected,
    protectedGroup,
    protectionBusy,
    onProtect,
    onChange,
    onAutoReconnect,
    onRefresh,
}) {
    const [tabIndex, setTabIndex] = React.useState(0);
    const [menuAnchor, setMenuAnchor] = React.useState(null);
    const [commandPending, setCommandPending] = React.useState(false);
    const [renamePending, setRenamePending] = React.useState(false);
    const panelConfig = useSelector((state) => state.panelConfig);
    const showAdvanced = panelConfig?.data.showAdvanced;
    const controlsDisabled = protectedGroup || protectionBusy || panelConfig.status !== "success";
    const sendAlert = useAlert();
    const { customDialog } = useBugCustomDialog();
    const renameStatus = React.useRef(null);
    const renameStatusListener = React.useRef(null);
    const selectedConnection = group.connections.find((connection) => connection.index === tabIndex);
    const validTx = selectedConnection?.direction === "outbound" && Boolean(selectedConnection.id);

    React.useEffect(() => {
        renameStatus.current = {
            programHandle,
            anyStreamConnected,
            protectedGroup,
            protectionBusy,
            configStatus: panelConfig.status,
        };
        renameStatusListener.current?.(renameStatus.current);
    }, [programHandle, anyStreamConnected, protectedGroup, protectionBusy, panelConfig.status]);

    React.useEffect(
        () => () => {
            renameStatus.current = null;
            renameStatusListener.current?.(null);
        },
        []
    );

    const handleCommand = async (target, action, id) => {
        if (controlsDisabled) return;
        setMenuAnchor(null);
        setCommandPending(true);
        sendAlert(`Requested ${action === "connect" ? "connection" : "disconnection"}`, { variant: "info" });
        try {
            const url = `/container/${panelId}/${target}/${action}`;
            const body = target === "group" ? { groupId: id } : { connectionId: id };
            const result = await AxiosCommand(url, body);
            if (!result) {
                sendAlert(`Failed to request ${action === "connect" ? "connection" : "disconnection"}`, {
                    variant: "error",
                });
            }
        } finally {
            setCommandPending(false);
        }
    };

    const handleTabChange = (_event, newIndex) => {
        setTabIndex(newIndex);
    };

    const handleRename = async () => {
        setMenuAnchor(null);
        setRenamePending(true);
        try {
            await customDialog({
                dialog: (
                    <GroupRenameDialog
                        group={group}
                        panelId={panelId}
                        programHandle={programHandle}
                        getStatus={() => renameStatus.current}
                        subscribeStatus={(listener) => {
                            renameStatusListener.current = listener;
                            listener(renameStatus.current);
                            return () => {
                                renameStatusListener.current = null;
                            };
                        }}
                        onRefresh={onRefresh}
                    />
                ),
            });
        } finally {
            setRenamePending(false);
        }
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
                    onAutoReconnect={onAutoReconnect}
                    connection={connection}
                    panelId={panelId}
                    showAdvanced={showAdvanced}
                    panelConfig={panelConfig}
                    connectionIndex={connection._connectionIndex}
                    protectedGroup={controlsDisabled}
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
                protectedGroup={controlsDisabled}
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
                                    disabled={commandPending || controlsDisabled}
                                >
                                    Connect All
                                </BugApiButton>
                            )}
                            {(group._anyconnected || group._anyconnecting) && (
                                <BugApiButton
                                    onClick={() => handleCommand("group", "disconnect", group.id)}
                                    variant="outlined"
                                    color="error"
                                    disabled={commandPending || controlsDisabled}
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
                                        !programHandle ||
                                        !group.id ||
                                        anyStreamConnected ||
                                        controlsDisabled ||
                                        renamePending
                                    }
                                    onClick={handleRename}
                                >
                                    <ListItemIcon>
                                        <EditIcon fontSize="small" />
                                    </ListItemIcon>
                                    Edit stream name
                                </MenuItem>
                                <Divider />
                                <MenuItem
                                    disabled={
                                        commandPending ||
                                        controlsDisabled ||
                                        !group.connections.some(
                                            (connection) => connection.direction === "outbound" && connection.id
                                        ) ||
                                        group._anyconnected ||
                                        group._anyconnecting
                                    }
                                    onClick={() => handleCommand("group", "connect", group.id)}
                                >
                                    <ListItemIcon>
                                        <LinkIcon fontSize="small" />
                                    </ListItemIcon>
                                    Connect All
                                </MenuItem>
                                <MenuItem
                                    disabled={
                                        commandPending ||
                                        controlsDisabled ||
                                        !validTx ||
                                        selectedConnection?._connected ||
                                        selectedConnection?._connecting
                                    }
                                    onClick={() => handleCommand("connection", "connect", selectedConnection.id)}
                                >
                                    <ListItemIcon>
                                        <LinkIcon fontSize="small" />
                                    </ListItemIcon>
                                    Connect
                                </MenuItem>
                                <MenuItem
                                    disabled={
                                        commandPending ||
                                        controlsDisabled ||
                                        !validTx ||
                                        (!selectedConnection?._connected && !selectedConnection?._connecting)
                                    }
                                    onClick={() => handleCommand("connection", "disconnect", selectedConnection.id)}
                                >
                                    <ListItemIcon>
                                        <LinkOffIcon fontSize="small" />
                                    </ListItemIcon>
                                    Disconnect
                                </MenuItem>
                                <MenuItem
                                    disabled={
                                        commandPending ||
                                        controlsDisabled ||
                                        (!group._anyconnected && !group._anyconnecting)
                                    }
                                    onClick={() => handleCommand("group", "disconnect", group.id)}
                                >
                                    <ListItemIcon>
                                        <LinkOffIcon fontSize="small" />
                                    </ListItemIcon>
                                    Disconnect All
                                </MenuItem>
                                <Divider />
                                <MenuItem
                                    role="menuitemcheckbox"
                                    aria-checked={protectedGroup}
                                    disabled={
                                        !programHandle ||
                                        !group.id ||
                                        protectionBusy ||
                                        panelConfig.status !== "success"
                                    }
                                    onClick={() => {
                                        setMenuAnchor(null);
                                        onProtect(programHandle, group.id, !protectedGroup);
                                    }}
                                >
                                    <ListItemIcon>{protectedGroup && <CheckIcon fontSize="small" />}</ListItemIcon>
                                    Protect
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
                    title={
                        <>
                            {group._title}{" "}
                            {protectedGroup && (
                                <LockIcon fontSize="small" aria-label="Protected" sx={{ verticalAlign: "middle" }} />
                            )}
                        </>
                    }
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
                                    key={connection._tabName}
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
