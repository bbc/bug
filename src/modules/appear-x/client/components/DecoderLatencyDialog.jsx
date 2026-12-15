import BugSelect from "@core/BugSelect";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { useState } from "react";

export default function DecoderLatencyDialog({ open, item, onDismiss, onConfirm }) {
    const [latency, setLatency] = useState(item.videoProfile.latency);

    return (
        <Dialog maxWidth="sm" open={open} onClose={onDismiss}>
            <DialogTitle>Latency: {item.videoProfile.label}</DialogTitle>
            <DialogContent sx={{ width: "24rem", pt: "12px !important" }}>
                <BugSelect
                    value={latency}
                    options={[
                        { id: "NORMAL", label: "Normal" },
                        { id: "LOW", label: "Low" },
                        { id: "ULL", label: "Ultra Low" },
                    ]}
                    onChange={(event) => setLatency(event.target.value)}
                />
            </DialogContent>
            <DialogActions>
                <Button onClick={onDismiss}>Cancel</Button>
                <Button
                    onClick={(event) => onConfirm(event, latency)}
                    autoFocus
                    disabled={latency === item.videoProfile.latency}
                >
                    Save
                </Button>
            </DialogActions>
        </Dialog>
    );
}
