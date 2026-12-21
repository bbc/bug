import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { Alert, Box, Stack, Switch, Typography } from "@mui/material";
import { useId } from "react";

function FormRow({ id, label, children }) {
    return (
        <Box
            sx={{
                display: "grid",
                gridTemplateColumns: "minmax(120px, 1fr) minmax(0, 2fr)",
                alignItems: "center",
                columnGap: 2,
            }}
        >
            <Typography component="label" htmlFor={id} variant="body2">
                {label}
            </Typography>
            {children}
        </Box>
    );
}

export function defaultDecoderIpInput(interfaces) {
    const first = interfaces.find((item) => item.name === "D1") || interfaces[0];
    const second =
        interfaces.find((item) => item.slot === first?.slot && item.name === "D2") ||
        interfaces.find((item) => item.slot === first?.slot && item.id !== first?.id);
    const path = (item) => ({ interfaceId: item?.id || "", address: item?.address || "", port: 5000, fec: false });
    return { label: "New input", seamless: false, inputBufferSize: 0, paths: [path(first), path(second)] };
}

export default function NewDecoderIpInputForm({ value, onChange, interfaces, showAdvanced }) {
    const id = useId();
    const updatePath = (index, changes) => {
        const paths = value.paths.map((path, i) => (i === index ? { ...path, ...changes } : path));
        update({ paths });
    };
    const update = (changes) => {
        const next = { ...value, ...changes };
        const activePaths = next.seamless ? next.paths : next.paths.slice(0, 1);
        const fec = activePaths.some((path) => path.fec);
        const min = fec ? 300 : next.seamless ? 1 : 0;
        const max = fec || next.seamless ? 400 : 0;
        if (next.inputBufferSize < min || next.inputBufferSize > max) {
            next.inputBufferSize = fec ? 300 : next.seamless ? 20 : 0;
        }
        onChange(next);
    };

    if (!interfaces.length) return <Alert severity="warning">No IP input interfaces are available.</Alert>;

    return (
        <Stack spacing={2} sx={{ py: 2 }}>
            <FormRow id={`${id}-label`} label="Label">
                <BugTextField
                    id={`${id}-label`}
                    value={value.label}
                    onChange={(event) => update({ label: event.target.value })}
                />
            </FormRow>
            <FormRow id={`${id}-seamless`} label="Seamless input">
                <Switch
                    inputProps={{ id: `${id}-seamless` }}
                    checked={value.seamless}
                    onChange={(event) => update({ seamless: event.target.checked })}
                />
            </FormRow>
            <FormRow id={`${id}-buffer-size`} label="Input buffer size (ms)">
                <BugTextField
                    id={`${id}-buffer-size`}
                    type="number"
                    value={value.inputBufferSize}
                    onChange={(event) => onChange({ ...value, inputBufferSize: event.target.value })}
                />
            </FormRow>
            {(value.seamless ? value.paths : value.paths.slice(0, 1)).map((path, index) => {
                const pathId = `${id}-path-${index}`;
                return (
                    <Stack key={index} spacing={1.5}>
                        <Typography variant="subtitle1">Input Path {index === 0 ? "A" : "B"}</Typography>
                        {showAdvanced && (
                            <FormRow id={`${pathId}-interface`} label="Interface">
                                <BugSelect
                                    id={`${pathId}-interface`}
                                    value={path.interfaceId}
                                    options={interfaces.map((item) => ({
                                        id: item.id,
                                        label: `${item.name || item.id} (${item.address})`,
                                    }))}
                                    onChange={(event) => {
                                        const selected = interfaces.find((item) => item.id === event.target.value);
                                        updatePath(index, {
                                            interfaceId: selected?.id || "",
                                            address: selected?.address || "",
                                        });
                                    }}
                                />
                            </FormRow>
                        )}
                        <FormRow id={`${pathId}-destination`} label="Destination">
                            <BugTextField
                                id={`${pathId}-destination`}
                                value={path.address}
                                onChange={(event) => updatePath(index, { address: event.target.value })}
                            />
                        </FormRow>
                        <FormRow id={`${pathId}-port`} label="Port">
                            <BugTextField
                                id={`${pathId}-port`}
                                type="number"
                                value={path.port}
                                onChange={(event) => updatePath(index, { port: event.target.value })}
                            />
                        </FormRow>
                        <FormRow id={`${pathId}-fec`} label="FEC">
                            <Switch
                                inputProps={{ id: `${pathId}-fec` }}
                                checked={path.fec}
                                onChange={(event) => updatePath(index, { fec: event.target.checked })}
                            />
                        </FormRow>
                    </Stack>
                );
            })}
        </Stack>
    );
}
