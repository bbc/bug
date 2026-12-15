import BugCard from "@core/BugCard";
import { useApiPoller } from "@hooks/ApiPoller";
import { CardContent, CardHeader, Grid, Typography, Stack, Divider } from "@mui/material";
import { Pie, PieChart } from "recharts";

export default function DiagnosticsCard({ panelId, height = "18rem" }) {
    const diagnostics = useApiPoller({
        polling: true,
        url: `/container/${panelId}/dish/diagnostics`,
        interval: 5000,
    });

    return (
        <BugCard>
            <CardHeader title={"Alignment"} />
            <CardContent
                sx={{
                    padding: 1,
                    "&.MuiCardContent-root:last-child": {
                        paddingBottom: 0,
                    },
                    width: "100%",
                    height,
                }}
            >
                {diagnostics?.data ? (
                    <>
                        <Grid sx={{ width: "100%", height: "90%" }} container spacing={0}>
                            <Grid
                                size={{ xs: 6 }}
                                sx={{
                                    paddingTop: "8px",
                                    "& path": {
                                        stroke: "#212121",
                                    },
                                    aspectRatio: "1 / 1",
                                }}
                            >
                                <Typography align="center">ELEVATION (TILT)</Typography>

                                <PieChart width="100%" height="100%">
                                    <Pie
                                        cx="25%"
                                        cy="70%"
                                        isAnimationActive={false}
                                        data={[
                                            {
                                                name: "",
                                                value: diagnostics?.data?.alignmentStats?.boresightElevationDeg - 2,
                                                fill: "#181818",
                                            },
                                            {
                                                name: "Current",
                                                value: 4,
                                                fill: "#971d4e",
                                                angle: diagnostics?.data?.alignmentStats?.boresightElevationDeg,
                                            },
                                            {
                                                name: "",
                                                value:
                                                    90 - diagnostics?.data?.alignmentStats?.boresightElevationDeg - 2,
                                                fill: "#181818",
                                            },
                                        ]}
                                        label={({ payload, cx, cy, midAngle, outerRadius }) => {
                                            const radian = Math.PI / 180;
                                            const radius = outerRadius * 1.2;
                                            const x = cx + radius * Math.cos(-midAngle * radian);
                                            const y = cy + radius * Math.sin(-midAngle * radian);

                                            return payload.angle ? (
                                                <text
                                                    x={x}
                                                    y={y}
                                                    textAnchor="middle"
                                                    dominantBaseline="middle"
                                                    fill="#971d4e"
                                                >
                                                    {Math.round(payload.angle)}&deg;
                                                </text>
                                            ) : null;
                                        }}
                                        startAngle={0}
                                        endAngle={90}
                                        innerRadius="100%"
                                        outerRadius="125%"
                                        paddingAngle={0}
                                        dataKey="value"
                                    />
                                    <Pie
                                        cx="25%"
                                        cy="70%"
                                        isAnimationActive={false}
                                        data={[
                                            {
                                                name: "",
                                                value:
                                                    diagnostics?.data?.alignmentStats?.desiredBoresightElevationDeg - 7,
                                                fill: "#181818",
                                            },
                                            {
                                                name: "Acceptable Range",
                                                value: 14,
                                                fill: "#337ab7",
                                                angle: diagnostics?.data?.alignmentStats?.desiredBoresightElevationDeg,
                                            },
                                            {
                                                name: "",
                                                value:
                                                    90 -
                                                    diagnostics?.data?.alignmentStats?.desiredBoresightElevationDeg -
                                                    7,
                                                fill: "#181818",
                                            },
                                        ]}
                                        label={({ payload, cx, cy, midAngle, outerRadius }) => {
                                            const radian = Math.PI / 180;
                                            const radius = outerRadius * 0.5;
                                            const x = cx + radius * Math.cos(-midAngle * radian);
                                            const y = cy + radius * Math.sin(-midAngle * radian);

                                            return payload.angle ? (
                                                <text
                                                    x={x}
                                                    y={y}
                                                    textAnchor="middle"
                                                    dominantBaseline="middle"
                                                    fill="#337ab7"
                                                >
                                                    {Math.round(payload.angle)}&deg;
                                                </text>
                                            ) : null;
                                        }}
                                        startAngle={0}
                                        endAngle={90}
                                        innerRadius="70%"
                                        outerRadius="95%"
                                        paddingAngle={0}
                                        dataKey="value"
                                    />
                                </PieChart>
                            </Grid>
                            <Grid
                                size={{ md: 6, xs: 12 }}
                                sx={{
                                    paddingTop: "8px",
                                    "& path": {
                                        stroke: "#212121",
                                    },
                                    aspectRatio: "1 / 1",
                                }}
                            >
                                <Typography align="center">AZIMUTH (ROTATION)</Typography>
                                <PieChart width="100%" height="100%">
                                    <Pie
                                        isAnimationActive={false}
                                        data={[
                                            {
                                                name: "",
                                                value:
                                                    (diagnostics?.data?.alignmentStats?.boresightAzimuthDeg < 0
                                                        ? 360 + diagnostics?.data?.alignmentStats?.boresightAzimuthDeg
                                                        : diagnostics?.data?.alignmentStats?.boresightAzimuthDeg) - 2,
                                                fill: "#181818",
                                            },
                                            {
                                                name: "Current",
                                                value: 4,
                                                fill: "#971d4e",
                                                angle: diagnostics?.data?.alignmentStats?.boresightAzimuthDeg,
                                            },
                                            {
                                                name: "",
                                                value:
                                                    360 -
                                                    (diagnostics?.data?.alignmentStats?.boresightAzimuthDeg < 0
                                                        ? 360 + diagnostics?.data?.alignmentStats?.boresightAzimuthDeg
                                                        : diagnostics?.data?.alignmentStats?.boresightAzimuthDeg) -
                                                    2,
                                                fill: "#181818",
                                            },
                                        ]}
                                        label={({ payload, cx, cy, midAngle, outerRadius }) => {
                                            const radian = Math.PI / 180;
                                            const radius = outerRadius * 1.15;
                                            const x = cx + radius * Math.cos(-midAngle * radian);
                                            const y = cy + radius * Math.sin(-midAngle * radian);

                                            return payload.angle ? (
                                                <text
                                                    x={x}
                                                    y={y}
                                                    textAnchor="middle"
                                                    dominantBaseline="middle"
                                                    fill="#971d4e"
                                                >
                                                    {Math.round(payload.angle)}&deg;
                                                </text>
                                            ) : null;
                                        }}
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
                                                name: "",
                                                value:
                                                    (diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg < 0
                                                        ? 360 +
                                                          diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg
                                                        : diagnostics?.data?.alignmentStats
                                                              ?.desiredBoresightAzimuthDeg) - 7,
                                                fill: "#181818",
                                            },
                                            {
                                                name: "Acceptable Range",
                                                value: 14,
                                                fill: "#337ab7",
                                                angle: diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg,
                                            },
                                            {
                                                name: "",
                                                value:
                                                    360 -
                                                    (diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg < 0
                                                        ? 360 +
                                                          diagnostics?.data?.alignmentStats?.desiredBoresightAzimuthDeg
                                                        : diagnostics?.data?.alignmentStats
                                                              ?.desiredBoresightAzimuthDeg) -
                                                    7,
                                                fill: "#181818",
                                            },
                                        ]}
                                        label={({ payload, cx, cy, midAngle, outerRadius }) => {
                                            const radian = Math.PI / 180;
                                            const radius = outerRadius * 0.3;
                                            const x = cx + radius * Math.cos(-midAngle * radian);
                                            const y = cy + radius * Math.sin(-midAngle * radian);

                                            return payload.angle ? (
                                                <text
                                                    x={x}
                                                    y={y}
                                                    textAnchor="middle"
                                                    dominantBaseline="middle"
                                                    fill="#337ab7"
                                                >
                                                    {Math.round(payload.angle)}&deg;
                                                </text>
                                            ) : null;
                                        }}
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
                        <Stack
                            direction="row"
                            spacing={4}
                            sx={{
                                justifyContent: "center",
                                alignItems: "center",
                                marginTop: "-2%",
                            }}
                        >
                            <Typography variant="overline" color="#337ab7" align="center">
                                Acceptable Range
                            </Typography>
                            <Typography variant="overline" color="#971d4e" align="center">
                                Current Position
                            </Typography>
                        </Stack>
                    </>
                ) : null}
            </CardContent>
        </BugCard>
    );
}
