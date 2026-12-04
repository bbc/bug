import React from "react";
import StatusCard from "../components/StatusCard";
import MapCard from "../components/MapCard";
import StatsChart from "../components/StatsChart";
import { Grid } from "@mui/material";

export default function MainPanel({ panelId }) {
    return (
        <>
            <Grid spacing={0}>
                <Grid size={{ md: 6, xs: 12 }} sx={{ padding: "8px" }}>
                    <MapCard panelId={panelId} />
                </Grid>
                <Grid size={{ md: 6, xs: 12 }} sx={{ padding: "8px" }}>
                    <StatusCard panelId={panelId} />
                </Grid>
                <Grid size={{ xs: 12 }} sx={{ padding: "8px" }}>
                    <StatsChart panelId={panelId} />
                </Grid>
            </Grid>
        </>
    );
}
