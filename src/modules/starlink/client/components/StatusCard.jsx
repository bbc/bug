import BugCard from "@core/BugCard";
import { useApiPoller } from "@hooks/ApiPoller";
import { CardContent, CardHeader, Grid } from "@mui/material";
import BugDetailsCard from "@core/BugDetailsCard";

export default function StatusCard({ panelId }) {
    const stats = useApiPoller({
        polling: true,
        url: "test",
        interval: 20,
    });

    return (
        <BugCard>
            <CardHeader title={"Service Status"} />
            <CardContent
                sx={{
                    padding: 1,
                    "&.MuiCardContent-root:last-child": {
                        paddingBottom: 0,
                    },
                }}
            >
                <BugDetailsCard
                    width="14rem"
                    items={[
                        { name: "Hardware Version", value: stats?.hardwareVersion || "unknown" },
                        { name: "Hardware Dish ID", value: stats?.hardwareDishId || "unknown" },
                        { name: "Uptime", value: `${stats?.uptime || 0}s` },
                        { name: "PoP Ping Latency", value: `${stats?.popPingLatencyMs || 0}ms` },
                        { name: "Download Throughput", value: `${stats?.downlinkThroughputBps || 0}bps` },
                        { name: "Uplink Throughput", value: `${stats?.uplinkThroughputBps || 0}bps` },
                        { name: "State", value: stats?.state || "unknown" },
                        { name: "Fraction Obstructed", value: stats?.fractionObstructed || 0 },
                    ]}
                />
            </CardContent>
        </BugCard>
    );
}
