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
    interfaces,
    tab,
    setTab,
}) {
    const [selection, setSelection] = useState(null);
    const firstInterface = interfaces.find((item) => item.name === "D1") ||
        interfaces.find((item) => item.name === "D3");
    const sources = [...internalSources].sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" })
    );
    const inputs = [...externalSources].sort((a, b) =>
        (a.label || a.id).localeCompare(b.label || b.id, undefined, { numeric: true, sensitivity: "base" })
    );

    const close = () => {
        setSelection(null);
        onClose();
    };

    const add = async () => {
        const draft =
            selection.type === "new"
                ? {
                      newInput: {
                          label: "New Input",
                          seamless: false,
                          inputBufferSize: 0,
                          paths: [{
                              interfaceId: firstInterface.id,
                              address: firstInterface.address,
                              port: 5000,
                              fec: false,
                          }],
                      },
                  }
                : { sourceId: selection.sourceId };
        if (await onAdd(draft)) {
            setSelection(null);
        }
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
                        setSelection(null);
                    }}
                    aria-label="Input type"
                >
                    <Tab label="External" value="external" />
                    <Tab label="Internal" value="internal" />
                </Tabs>
                {saveError && <Alert severity="error">{saveError}</Alert>}
                <Box sx={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto" }}>
                    {tab === "internal" ? (
                        <>
                            <List>
                                {sources.map((source) => (
                                    <ListItemButton
                                        key={source.id}
                                        selected={selection?.sourceId === source.id}
                                        onClick={() => setSelection({ sourceId: source.id })}
                                    >
                                        <Radio checked={selection?.sourceId === source.id} />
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
                                <ListItemButton
                                    disabled={!firstInterface}
                                    selected={selection?.type === "new"}
                                    onClick={() => setSelection({ type: "new" })}
                                >
                                    <Radio checked={selection?.type === "new"} disabled={!firstInterface} />
                                    <ListItemText primary="Add new" />
                                </ListItemButton>
                                {inputs.map((source) => (
                                    <ListItemButton
                                        key={source.id}
                                        disabled={!source.selectable}
                                        selected={!!source.sourceId && selection?.sourceId === source.sourceId}
                                        onClick={() => setSelection({ sourceId: source.sourceId })}
                                    >
                                        <Radio
                                            checked={!!source.sourceId && selection?.sourceId === source.sourceId}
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
                        </>
                    )}
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={close} disabled={saving}>
                    Cancel
                </Button>
                <Button
                    onClick={add}
                    disabled={saving || !selection || (selection.type === "new" && !firstInterface)}
                >
                    Add
                </Button>
            </DialogActions>
        </Dialog>
    );
}
