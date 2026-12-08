import StatusChart from "../components/StatusChart";
import MapCard from "../components/MapCard";
import DiagnosticsCard from "../components/DiagnosticsCard";
import AlignmentCard from "../components/AlignmentCard";
import { Grid } from "@mui/material";

export default function MainPanel({ panelId }) {
    return (
        <Grid container spacing={0}>
            <Grid size={{ md: 4, xs: 12 }} sx={{ padding: "8px" }}>
                <MapCard panelId={panelId} />
            </Grid>
            <Grid size={{ md: 4, xs: 12 }} sx={{ padding: "8px" }}>
                <AlignmentCard panelId={panelId} />
            </Grid>
            <Grid size={{ md: 4, xs: 12 }} sx={{ padding: "8px" }}>
                <DiagnosticsCard panelId={panelId} />
            </Grid>
            <Grid size={{ xs: 12 }} sx={{ padding: "8px" }}>
                <StatusChart panelId={panelId} />
            </Grid>
        </Grid>
    );
}
