import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { Alert, Box, Stack, Switch, Typography } from "@mui/material";
import { useId } from "react";
import DecoderDestinationField from "./DecoderDestinationField";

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
    const first = interfaces.find((item) => item.name === "D1") || interfaces.find((item) => item.name === "D3");
    const preferredSecondName = { D1: "D2", D3: "D4" }[first?.name];
    const secondOptions = interfaces.filter((item) => item.slot === first?.slot && ["D2", "D4"].includes(item.name));
    const second = secondOptions.find((item) => item.name === preferredSecondName) || secondOptions[0];
    const path = (item) => ({ interfaceId: item?.id || "", address: item?.address || "", port: 5000, fec: false });
    return { label: "New input", seamless: false, inputBufferSize: 0, paths: [path(first), path(second)] };
}

export default function NewDecoderIpInputForm({ value, onChange, interfaces, showAdvanced }) {
    const id = useId();
    const getPathInterfaces = (index) => {
        const allowedNames = index === 0 ? ["D1", "D3"] : ["D2", "D4"];
        const first = interfaces.find((item) => item.id === value.paths[0]?.interfaceId);
        return interfaces.filter((item) => {
            if (!allowedNames.includes(item.name)) return false;
            if (index === 1 && value.seamless) return item.slot === first?.slot;
            if (index === 0 && value.seamless) {
                return interfaces.some(
                    (candidate) => candidate.slot === item.slot && ["D2", "D4"].includes(candidate.name)
                );
            }
            return true;
        });
    };
    const updatePath = (index, changes) => {
        const paths = value.paths.map((path, i) => (i === index ? { ...path, ...changes } : path));
        if (index === 0 && changes.interfaceId && value.seamless) {
            const selected = interfaces.find((item) => item.id === changes.interfaceId);
            const preferredName = { D1: "D2", D3: "D4" }[selected?.name];
            const secondOptions = interfaces.filter(
                (item) => item.slot === selected?.slot && ["D2", "D4"].includes(item.name)
            );
            if (!secondOptions.some((item) => item.id === paths[1].interfaceId)) {
                const second = secondOptions.find((item) => item.name === preferredName) || secondOptions[0];
                if (second) paths[1] = { ...paths[1], interfaceId: second.id, address: second.address };
            }
        }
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

    if (!interfaces.some((item) => ["D1", "D3"].includes(item.name))) {
        return <Alert severity="warning">No enabled D1 or D3 input interfaces are available.</Alert>;
    }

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
                    onChange={(event) => {
                        const seamless = event.target.checked;
                        const paths = seamless
                            ? value.paths.map((path, index) => index === 1 ? { ...path, port: value.paths[0].port } : path)
                            : value.paths;
                        update({ seamless, paths });
                    }}
                />
            </FormRow>
            <FormRow id={`${id}-fec`} label="FEC">
                <Switch
                    inputProps={{ id: `${id}-fec` }}
                    checked={value.paths[0]?.fec === true}
                    onChange={(event) =>
                        update({ paths: value.paths.map((path) => ({ ...path, fec: event.target.checked })) })
                    }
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
                const pathInterfaces = getPathInterfaces(index);
                return (
                    <Stack key={`index-${pathId}`} spacing={1.5}>
                        <Typography variant="subtitle1">Input Path {index === 0 ? "A" : "B"}</Typography>
                        {showAdvanced && (pathInterfaces.length !== 1 || pathInterfaces[0].id !== path.interfaceId) && (
                            <FormRow id={`${pathId}-interface`} label="Interface">
                                <BugSelect
                                    id={`${pathId}-interface`}
                                    value={
                                        pathInterfaces.some((item) => item.id === path.interfaceId)
                                            ? path.interfaceId
                                            : ""
                                    }
                                    options={pathInterfaces.map((item) => ({
                                        id: item.id,
                                        label: `${item.name || item.id} (${item.address})`,
                                    }))}
                                    onChange={(event) => {
                                        const selected = pathInterfaces.find((item) => item.id === event.target.value);
                                        updatePath(index, {
                                            interfaceId: selected?.id || "",
                                            address: selected?.address || "",
                                        });
                                    }}
                                />
                            </FormRow>
                        )}
                        <FormRow id={`${pathId}-destination`} label="Destination">
                            <DecoderDestinationField
                                id={`${pathId}-destination`}
                                value={path.address}
                                pathName={index === 0 ? "A" : "B"}
                                interfaceAddress={interfaces.find((item) => item.id === path.interfaceId)?.address}
                                onChange={(address) => updatePath(index, { address })}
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
                    </Stack>
                );
            })}
        </Stack>
    );
}
