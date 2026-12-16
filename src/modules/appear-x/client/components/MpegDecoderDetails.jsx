import BugDetailsCard from "@core/BugDetailsCard";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { Grid } from "@mui/material";
import React from "react";
import MpegDecoderAudio from "./MpegDecoderAudio";
import MpegDecoderOutput from "./MpegDecoderOutput";

export default function MpegDecoderDetails({ panelId, serviceId }) {
    const [values, setValues] = React.useState({
        inputType: "IP",
        inputAddress: "",
        inputPort: "",
        videoProfile: "video-1",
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
                    </Grid>
                    <Grid size={{ xs: 12, xl: 6 }}>
                        <MpegDecoderAudio key={`${panelId}:${serviceId}`} panelId={panelId} serviceId={serviceId} />
                    </Grid>
                </Grid>
            </Grid>
            <Grid size={{ xs: 12, md: 6, xl: 4 }}>
                <MpegDecoderOutput key={`${panelId}:${serviceId}`} panelId={panelId} serviceId={serviceId} />
            </Grid>
        </Grid>
    );
}
