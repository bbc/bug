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
import NewDecoderIpInputForm, { defaultDecoderIpInput } from "./NewDecoderIpInputForm";

export default function AddDecoderInputDialog({
    open,
    onClose,
    onAdd,
    saving,
    saveError,
    internalSources,
    externalSources,
    interfaces,
    showAdvanced,
    tab,
    setTab,
}) {
    const [selectedSource, setSelectedSource] = useState("");
    const [newInput, setNewInput] = useState(() => defaultDecoderIpInput(interfaces));
    const sources = [...internalSources].sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" })
    );
    const inputs = [...externalSources].sort((a, b) =>
        (a.label || a.id).localeCompare(b.label || b.id, undefined, { numeric: true, sensitivity: "base" })
    );

    const close = () => {
        setSelectedSource("");
        setNewInput(defaultDecoderIpInput(interfaces));
        onClose();
    };

    const add = async () => {
        const number = (value) => (String(value).trim() === "" ? null : Number(value));
        const selection =
            tab === "new"
                ? {
                      newInput: {
                          ...newInput,
                          inputBufferSize: number(newInput.inputBufferSize),
                          paths: (newInput.seamless ? newInput.paths : newInput.paths.slice(0, 1)).map((path) => ({
                              ...path,
                              port: number(path.port),
                          })),
                      },
                  }
                : { sourceId: selectedSource };
        if (await onAdd(selection)) {
            setSelectedSource("");
            setNewInput(defaultDecoderIpInput(interfaces));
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
                        setSelectedSource("");
                    }}
                    aria-label="Input type"
                >
                    <Tab label="New IP input" value="new" />
                    <Tab label="Existing IP input" value="existing" />
                    <Tab label="Internal encoder" value="internal" />
                </Tabs>
                {saveError && <Alert severity="error">{saveError}</Alert>}
                <Box sx={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto" }}>
                    {tab === "new" ? (
                        <NewDecoderIpInputForm
                            value={newInput}
                            onChange={setNewInput}
                            interfaces={interfaces}
                            showAdvanced={showAdvanced}
                        />
                    ) : tab === "internal" ? (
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
                <Button
                    onClick={add}
                    disabled={
                        saving ||
                        (tab === "new"
                            ? !interfaces.some((item) => ["D1", "D3"].includes(item.name))
                            : !selectedSource)
                    }
                >
                    Add
                </Button>
            </DialogActions>
        </Dialog>
    );
}
