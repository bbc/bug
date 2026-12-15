import BugSelect from "@core/BugSelect";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { useState } from "react";

export default function ColorProfileDialog({ open, item, profiles, onDismiss, onConfirm }) {
    const [profileId, setProfileId] = useState(item.colorProfileId || "");
    const options = profiles.some((profile) => profile.id === item.colorProfileId)
        ? profiles
        : [{
            id: item.colorProfileId || "",
            label: item.colorProfileId ? "Current profile unavailable" : "No color profile",
            disabled: true,
        }, ...profiles];

    return (
        <Dialog maxWidth="sm" open={open} onClose={onDismiss}>
            <DialogTitle>Color Profile: {item.label || item.serviceName}</DialogTitle>
            <DialogContent sx={{ width: "24rem", pt: "12px !important" }}>
                <BugSelect
                    label="Color Profile"
                    value={profileId}
                    options={options}
                    onChange={(event) => setProfileId(event.target.value)}
                />
            </DialogContent>
            <DialogActions>
                <Button onClick={onDismiss}>Cancel</Button>
                <Button
                    onClick={(event) => onConfirm(event, profileId)}
                    color="primary"
                    autoFocus
                    disabled={profileId === item.colorProfileId || !profiles.some((profile) => profile.id === profileId)}
                >
                    Save
                </Button>
            </DialogActions>
        </Dialog>
    );
}
