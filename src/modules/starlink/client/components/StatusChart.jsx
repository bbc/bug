import BugCard from "@core/BugCard";
import { CardContent, CardHeader } from "@mui/material";
import BugChart from "@core/BugChart";

export default function StatusChart({ panelId, height = "18rem" }) {
    return (
        <BugCard>
            <CardHeader title={"Performance History"} />
            <CardContent
                sx={{
                    padding: 1,
                    "&.MuiCardContent-root:last-child": {
                        paddingBottom: 0,
                    },
                    height,
                }}
            >
                <BugChart
                    sx={{ height: 300 }}
                    url={`/container/${panelId}/dish/status`}
                    series={[
                        {
                            key: "downlinkThroughputMps",
                            name: "Downlink Throughput",
                            color: "#337ab7",
                            unit: "Mb/s",
                        },
                        {
                            key: "uplinkThroughputMps",
                            name: "Uplink Throughput",
                            color: "#bb2828",
                            unit: "Mb/s",
                        },
                        {
                            key: "popPingLatencyMs",
                            name: "PoP Latency",
                            color: "#e27d36",
                            unit: "ms",
                        },
                    ]}
                />
            </CardContent>
        </BugCard>
    );
}
