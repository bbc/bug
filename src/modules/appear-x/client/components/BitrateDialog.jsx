import BugTextField from "@core/BugTextField";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment } from "@mui/material";
import React from "react";
import { bitrateRange } from "../../container/utils/mpeg-video-constraints.mjs";

export default function BitrateDialog({ open, item, onDismiss, onConfirm }) {
    const [value, setValue] = React.useState(null);

    React.useEffect(() => {
        if (Number.isInteger(item?.videoProfile?.bitrate)) {
            setValue(item.videoProfile.bitrate / 1000000);
        }
    }, [item]);

    const handleSubmit = async (event) => {
        onConfirm(event, Math.round(Number(value) * 1000000));
    };

    const range = bitrateRange(item?.videoProfile?.bitrateProfile);
    const valid = range && Number.isFinite(Number(value)) && Number(value) >= range.min && Number(value) <= range.max;

    return (
        <Dialog maxWidth="sm" open={open} onClose={onDismiss}>
            <DialogTitle>Bitrate: {item?.videoProfile?.label}</DialogTitle>
            <DialogContent>
                <BugTextField
                    changeOnBlur
                    fullWidth
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    disabled={!range}
                    type="text"
                    InputProps={{
                        endAdornment: <InputAdornment position="end">Mb/s</InputAdornment>,
                    }}
                    helperText={range ? `Choose a value between ${range.min} and ${range.max} Mb/s` : "Unsupported configuration; use the Appear UI."}
                />
            </DialogContent>
            <DialogActions>
                <Button onClick={onDismiss}>Cancel</Button>
                <Button type="submit" onClick={handleSubmit} color="primary" autoFocus disabled={!valid}>
                    Save
                </Button>
            </DialogActions>
        </Dialog>
    );
}
