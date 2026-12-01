import BugTextField from "@core/BugTextField";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import AxiosPut from "@utils/AxiosPut";
import { useAlert } from "@utils/Snackbar";
import React from "react";

export default function GroupRenameDialog({
    open,
    onConfirm,
    onDismiss,
    group,
    panelId,
    programHandle,
    getStatus,
    subscribeStatus,
    onRefresh,
}) {
    const [name, setName] = React.useState(group.name || "");
    const [pending, setPending] = React.useState(false);
    const [status, setStatus] = React.useState(getStatus);
    const sendAlert = useAlert();

    React.useEffect(() => subscribeStatus(setStatus), [subscribeStatus]);

    const getRestriction = (current) => {
        if (!current || current.programHandle !== programHandle) return "This stream is no longer available.";
        if (current.protectedGroup) return "Unprotect this stream before editing the name.";
        if (current.protectionBusy) return "Updating stream protection.";
        if (current.configStatus !== "success") return "Waiting for panel configuration.";
        if (current.anyStreamConnected) return "Disconnect all streams before editing the name.";
        return "";
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!name.trim() || pending || getRestriction(getStatus())) return;
        setPending(true);
        try {
            const result = await AxiosPut(
                `/container/${panelId}/group/${encodeURIComponent(programHandle)}/${encodeURIComponent(group.id)}/name`,
                { name }
            );
            if (!result) {
                sendAlert("Failed to update stream name", { variant: "error" });
                return;
            }
            onRefresh();
            sendAlert(result.refreshed ? "Stream name updated" : "Stream name saved, but refresh failed", {
                variant: result.refreshed ? "success" : "warning",
            });
            onConfirm(event);
        } finally {
            setPending(false);
        }
    };

    return (
        <Dialog open={open} onClose={() => !pending && onDismiss()} fullWidth maxWidth="xs">
            <form onSubmit={handleSubmit}>
                <DialogTitle>Edit stream name</DialogTitle>
                <DialogContent>
                    <BugTextField
                        autoFocus
                        label="Stream name"
                        variant="standard"
                        value={name}
                        disabled={pending}
                        helperText={getRestriction(status)}
                        onChange={(event) => setName(event.target.value)}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={onDismiss} disabled={pending}>
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="contained"
                        disabled={pending || Boolean(getRestriction(status)) || !name.trim()}
                    >
                        Save
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}
