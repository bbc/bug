import BugCard from "@core/BugCard";
import { useApiPoller } from "@hooks/ApiPoller";
import { CardContent, CardHeader, Grid, Typography } from "@mui/material";
import { Pie, PieChart } from "recharts";

export default function DiagnosticsCard({ panelId }) {
    const diagnostics = useApiPoller({
        polling: true,
        url: `/container/${panelId}/dish/diagnostics`,
        interval: 5000,
    });

    console.log(diagnostics?.data?.alignmentStats);

    return (
        <BugCard>
            <CardHeader title={"Alignment"} />
            <CardContent
                sx={{
                    padding: 1,
                    "&.MuiCardContent-root:last-child": {
                        paddingBottom: 0,
                    },
                }}
            >
                {diagnostics?.data ? (
                    <Grid container spacing={0}>
                        <Grid
                            size={{ md: 6, xs: 12 }}
                            sx={{
                                padding: "8px",
                                "& path": {
                                    stroke: "#212121",
                                },
                            }}
                        >
                            <Typography align="center">ELEVATION (TILT)</Typography>

                            <PieChart width="100%" height="100%">
                                <Pie
                                    isAnimationActive={false}
                                    data={[
                                        {
                                            name: "Group A",
                                            value: diagnostics?.data?.alignmentStats?.boresightElevationDeg - 2,
                                            fill: "#181818",
                                        },
                                        { name: "Group B", value: 4, fill: "#971d4e" },
                                        {
                                            name: "Group C",
                                            value: 90 - diagnostics?.data?.alignmentStats?.boresightElevationDeg - 2,
                                            fill: "#181818",
                                        },
                                    ]}
                                    startAngle={0}
                                    endAngle={90}
                                    innerRadius="75%"
                                    outerRadius="100%"
                                    paddingAngle={0}
                                    dataKey="value"
                                />
                                <Pie
                                    isAnimationActive={false}
                                    data={[
                                        {
                                            name: "Group A",
                                            value: diagnostics?.data?.alignmentStats?.desiredBoresightElevationDeg - 7,
                                            fill: "#181818",
                                        },
                                        { name: "Group B", value: 14, fill: "#337ab7" },
                                        {
                                            name: "Group C",
                                            value:
                                                90 -
                                                diagnostics?.data?.alignmentStats?.desiredBoresightElevationDeg -
                                                7,
                                            fill: "#181818",
                                        },
                                    ]}
                                    startAngle={0}
                                    endAngle={90}
                                    innerRadius="45%"
                                    outerRadius="70%"
                                    paddingAngle={0}
                                    dataKey="value"
                                />
                            </PieChart>
                        </Grid>
                        <Grid
                            size={{ md: 6, xs: 12 }}
                            sx={{
                                padding: "8px",
                                "& path": {
                                    stroke: "#212121",
                                },
                            }}
                        >
                            <Typography align="center">AZIMUTH (ROTATION)</Typography>
                            <PieChart width="100%" height="100%">
                                <Pie
                                    isAnimationActive={false}
                                    data={[
                                        {
                                            name: "Group A",
                                            value:
                                                (diagnostics?.data?.alignmentStats?.boresightAzimuthDeg < 0
                                                    ? 360 + diagnostics?.data?.alignmentStats?.boresightAzimuthDeg
                                                    : diagnostics?.data?.alignmentStats?.boresightAzimuthDeg) - 2,
                                            fill: "#181818",
                                        },
                                        { name: "Group B", value: 4, fill: "#971d4e" },
                                        {
                                            name: "Group C",
                                            value:
                                                360 -
                                                (diagnostics?.data?.alignmentStats?.boresightAzimuthDeg < 0
                                                    ? 360 + diagnostics?.data?.alignmentStats?.boresightAzimuthDeg
                                                    : diagnostics?.data?.alignmentStats?.boresightAzimuthDeg) -
                                                2,
                                            fill: "#181818",
                                        },
                                    ]}
                                    startAngle={450}
                                    endAngle={90}
                                    innerRadius="75%"
                                    outerRadius="100%"
                                    paddingAngle={0}
                                    dataKey="value"
                                />
                                <Pie
                                    isAnimationActive={false}
                                    data={[
                                        {
                                            name: "Group A",
                                            value:
                                                (diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg < 0
                                                    ? 360 +
                                                      diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg
                                                    : diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg) -
                                                7,
                                            fill: "#181818",
                                        },
                                        { name: "Group B", value: 14, fill: "#337ab7" },
                                        {
                                            name: "Group C",
                                            value:
                                                360 -
                                                (diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg < 0
                                                    ? 360 +
                                                      diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg
                                                    : diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg) -
                                                7,
                                            fill: "#181818",
                                        },
                                    ]}
                                    startAngle={450}
                                    endAngle={90}
                                    innerRadius="45%"
                                    outerRadius="70%"
                                    paddingAngle={0}
                                    dataKey="value"
                                />
                            </PieChart>
                        </Grid>
                    </Grid>
                ) : null}
            </CardContent>
        </BugCard>
    );
}
