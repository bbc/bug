import BugSelect from "@core/BugSelect";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid } from "@mui/material";
import React from "react";
import {
    bitrateRange,
    setLatency as updateLatency,
    validBitrate,
} from "../../container/utils/mpeg-video-constraints.mjs";

export default function LatencyDialog({ open, item, onDismiss, onConfirm }) {
    const [latency, setLatency] = React.useState(item?.videoProfile?.latency);
    const profile = item?.videoProfile?.bitrateProfile;
    const proposed = bitrateRange(profile) ? structuredClone(profile) : null;
    if (proposed) updateLatency(proposed, latency);
    const range = bitrateRange(proposed);
    const canSave = latency !== item?.videoProfile?.latency && validBitrate(proposed);

    const handleSubmit = async (event) => {
        onConfirm(event, latency);
    };

    return (
        <Dialog maxWidth="sm" open={open} onClose={onDismiss}>
            <DialogTitle>Latency: {item?.videoProfile?.label}</DialogTitle>
            <DialogContent>
                <Grid container spacing={4} sx={{ width: "24rem", marginTop: "12px" }}>
                    <Grid size={{ xs: 12 }}>
                        <BugSelect
                            value={latency}
                            options={[
                                { id: "NORMAL", label: "Normal" },
                                { id: "LOW", label: "Low" },
                                { id: "ULL", label: "Ultra Low" },
                            ]}
                            onChange={(event) => setLatency(event.target.value)}
                        ></BugSelect>
                    </Grid>
                    {!canSave && latency !== item?.videoProfile?.latency && (
                        <Grid size={{ xs: 12 }}>
                            <Alert severity="warning">
                                {range
                                    ? `Current bitrate must be ${range.min}-${range.max} Mb/s for this latency. Adjust it first.`
                                    : "This configuration must be changed in the Appear UI."}
                            </Alert>
                        </Grid>
                    )}
                </Grid>
            </DialogContent>
            <DialogActions>
                <Button onClick={onDismiss}>Cancel</Button>
                <Button type="submit" onClick={handleSubmit} color="primary" autoFocus disabled={!canSave}>
                    Save
                </Button>
            </DialogActions>
        </Dialog>
    );
}
