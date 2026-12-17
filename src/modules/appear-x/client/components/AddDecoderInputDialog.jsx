import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    List,
    ListItemButton,
    ListItemText,
    Radio,
    Tab,
    Tabs,
} from "@mui/material";
import { useState } from "react";

export default function AddDecoderInputDialog({
    open,
    onClose,
    onAdd,
    saving,
    saveError,
    internalSources,
    externalSources,
    tab,
    setTab,
}) {
    const [selectedSource, setSelectedSource] = useState("");
    const sources = [...internalSources].sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" })
    );
    const inputs = [...externalSources].sort((a, b) =>
        (a.label || a.id).localeCompare(b.label || b.id, undefined, { numeric: true, sensitivity: "base" })
    );

    const close = () => {
        setSelectedSource("");
        onClose();
    };

    const add = async () => {
        if (await onAdd(selectedSource)) setSelectedSource("");
    };

    return (
        <Dialog
            open={open}
            onClose={close}
            fullWidth
            maxWidth="sm"
            slotProps={{ paper: { sx: { height: "min(640px, calc(100dvh - 64px))" } } }}
        >
            <DialogTitle>Add input</DialogTitle>
            <DialogContent sx={{ display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 0 }}>
                <Tabs
                    value={tab}
                    onChange={(_event, value) => {
                        setTab(value);
                        setSelectedSource("");
                    }}
                    aria-label="Input type"
                >
                    <Tab label="New IP input" value="new" disabled />
                    <Tab label="Existing IP input" value="existing" />
                    <Tab label="Internal encoder" value="internal" />
                </Tabs>
                <Alert severity="info">Creating a new IP input is not available yet.</Alert>
                {saveError && <Alert severity="error">{saveError}</Alert>}
                <Box sx={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto" }}>
                    {tab === "internal" ? (
                        <>
                            <List>
                                {sources.map((source) => (
                                    <ListItemButton
                                        key={source.id}
                                        selected={selectedSource === source.id}
                                        onClick={() => setSelectedSource(source.id)}
                                    >
                                        <Radio checked={selectedSource === source.id} />
                                        <ListItemText primary={source.label} />
                                    </ListItemButton>
                                ))}
                            </List>
                            {sources.length === 0 && (
                                <Alert severity="warning">No internal sources are available.</Alert>
                            )}
                        </>
                    ) : (
                        <>
                            <List>
                                {inputs.map((source) => (
                                    <ListItemButton
                                        key={source.id}
                                        disabled={!source.selectable}
                                        selected={!!source.sourceId && selectedSource === source.sourceId}
                                        onClick={() => setSelectedSource(source.sourceId)}
                                    >
                                        <Radio
                                            checked={!!source.sourceId && selectedSource === source.sourceId}
                                            disabled={!source.selectable}
                                        />
                                        <ListItemText
                                            primary={source.label || `Unlabelled input (${source.id})`}
                                            secondary={[source.usage, source.unavailableReason]
                                                .filter(Boolean)
                                                .join(" - ")}
                                        />
                                    </ListItemButton>
                                ))}
                            </List>
                            {inputs.length === 0 && <Alert severity="warning">No IP inputs are available.</Alert>}
                        </>
                    )}
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={close} disabled={saving}>
                    Cancel
                </Button>
                <Button onClick={add} disabled={!selectedSource || saving}>
                    Add
                </Button>
            </DialogActions>
        </Dialog>
    );
}
