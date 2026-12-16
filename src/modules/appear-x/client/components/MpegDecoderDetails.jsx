import BugDetailsCard from "@core/BugDetailsCard";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Box, Grid, Switch, Tooltip } from "@mui/material";
import React from "react";
import MpegDecoderAudio from "./MpegDecoderAudio";

export default function MpegDecoderDetails({ panelId, serviceId }) {
    const [values, setValues] = React.useState({
        inputType: "IP",
        inputAddress: "",
        inputPort: "",
        videoProfile: "video-1",
        outputEnabled: true,
        outputLabel: "101",
        sdiType: "3G",
        connector: "1A/C",
        outputVideoProfile: "video-1",
        colourProfile: "SDR",
        testGeneratorProfile: "Off",
        signalLoss: "BLACK_FRAME",
        referenceClockMode: "LOCKED_TO_SOURCE",
        latencyAdjustment: false,
    });

    const setValue = (name) => (event) => {
        setValues((current) => ({ ...current, [name]: event.target.value }));
    };

    const select = (name, options) => <BugSelect value={values[name]} onChange={setValue(name)} options={options} />;

    const textField = (name, placeholder) => (
        <BugTextField value={values[name]} onChange={setValue(name)} placeholder={placeholder} />
    );

    return (
        <Grid container spacing={1} sx={{ padding: "4px" }}>
            <Grid size={{ xs: 12, md: 6, xl: 8 }}>
                <Grid container spacing={1}>
                    <Grid size={{ xs: 12, xl: 6 }}>
                        <BugDetailsCard
                            title="Input"
                            footerAlert={{ message: "Placeholder only; not connected to the device." }}
                            items={[
                                {
                                    name: "Input Type",
                                    value: select("inputType", [
                                        { id: "IP", label: "IP" },
                                        { id: "SDI", label: "SDI" },
                                    ]),
                                },
                                { name: "Address", value: textField("inputAddress", "Input address") },
                                { name: "Port", value: textField("inputPort", "Port") },
                            ]}
                        />
                        <BugDetailsCard
                            title="Video Profile"
                            footerAlert={{ message: "Placeholder only; not connected to the device." }}
                            items={[{ name: "Name", value: textField("videoProfile", "Profile name") }]}
                        />
                    </Grid>
                    <Grid size={{ xs: 12, xl: 6 }}>
                        <MpegDecoderAudio key={`${panelId}:${serviceId}`} panelId={panelId} serviceId={serviceId} />
                    </Grid>
                </Grid>
            </Grid>
            <Grid size={{ xs: 12, md: 6, xl: 4 }}>
                <BugDetailsCard
                    title="Output"
                    width="11rem"
                    footerAlert={{ message: "Placeholder only; not connected to the device." }}
                    items={[
                        {
                            name: "Enabled",
                            value: (
                                <Switch
                                    checked={values.outputEnabled}
                                    onChange={(event) =>
                                        setValues((current) => ({ ...current, outputEnabled: event.target.checked }))
                                    }
                                />
                            ),
                        },
                        { name: "Label", value: textField("outputLabel", "Label") },
                        {
                            name: "Slot",
                            value: <BugTextField disabled value="4" />,
                        },
                        {
                            name: "SDI Type",
                            value: select("sdiType", [
                                { id: "3G", label: "3G" },
                                { id: "12G", label: "12G" },
                            ]),
                        },
                        {
                            name: "Connector",
                            value: select("connector", [
                                { id: "1A/C", label: "1A/C" },
                                { id: "1B/D", label: "1B/D" },
                            ]),
                        },
                        {
                            name: "Video Profile",
                            value: select("outputVideoProfile", [
                                { id: "video-1", label: "video-1" },
                                { id: "video-2", label: "video-2" },
                            ]),
                        },
                        {
                            name: "Colour Profile",
                            value: select("colourProfile", [
                                { id: "SDR", label: "SDR" },
                                { id: "HDR", label: "HDR" },
                            ]),
                        },
                        {
                            name: "Test Generator Profile",
                            value: select("testGeneratorProfile", [
                                { id: "Off", label: "Off" },
                                { id: "test-1", label: "test-1" },
                            ]),
                        },
                        {
                            name: "Signal Loss",
                            value: select("signalLoss", [
                                { id: "BLACK_FRAME", label: "Black Frame" },
                                { id: "FREEZE_FRAME", label: "Freeze Frame" },
                                { id: "COLOR_BAR", label: "Color Bar" },
                            ]),
                        },
                        {
                            name: "Reference Clock Mode",
                            value: select("referenceClockMode", [
                                { id: "LOCKED_TO_SOURCE", label: "Locked to Source" },
                                { id: "INTERNAL", label: "Internal" },
                            ]),
                        },
                        {
                            name: "Latency Adjustment",
                            value: (
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                    <Switch
                                        checked={values.latencyAdjustment}
                                        onChange={(event) =>
                                            setValues((current) => ({
                                                ...current,
                                                latencyAdjustment: event.target.checked,
                                            }))
                                        }
                                    />
                                    <Tooltip title="Adjust output latency">
                                        <InfoOutlinedIcon fontSize="small" />
                                    </Tooltip>
                                </Box>
                            ),
                        },
                    ]}
                />
            </Grid>
        </Grid>
    );
}
