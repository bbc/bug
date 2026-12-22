import { Grid } from "@mui/material";
import MpegDecoderAudio from "./MpegDecoderAudio";
import MpegDecoderInput from "./MpegDecoderInput";
import MpegDecoderOutput from "./MpegDecoderOutput";

export default function MpegDecoderDetails({ panelId, serviceId, onServiceNameChange }) {
    return (
        <Grid container spacing={1} sx={{ padding: "4px" }}>
            <Grid size={{ xs: 12, md: 6, xl: 8 }}>
                <Grid container spacing={1}>
                    <Grid size={{ xs: 12, xl: 6 }}>
                        <MpegDecoderInput
                            key={`${panelId}:${serviceId}`}
                            panelId={panelId}
                            serviceId={serviceId}
                        />
                    </Grid>
                    <Grid size={{ xs: 12, xl: 6 }}>
                        <MpegDecoderAudio key={`${panelId}:${serviceId}`} panelId={panelId} serviceId={serviceId} />
                    </Grid>
                </Grid>
            </Grid>
            <Grid size={{ xs: 12, md: 6, xl: 4 }}>
                <MpegDecoderOutput
                    key={`${panelId}:${serviceId}`}
                    panelId={panelId}
                    serviceId={serviceId}
                    onServiceNameChange={onServiceNameChange}
                />
            </Grid>
        </Grid>
    );
}
