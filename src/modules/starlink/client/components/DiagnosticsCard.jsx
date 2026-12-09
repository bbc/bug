import BugCard from "@core/BugCard";
import { useApiPoller } from "@hooks/ApiPoller";
import { CardContent, CardHeader } from "@mui/material";
import BugDetailsCard from "@core/BugDetailsCard";
import TimeAgo from "javascript-time-ago";

export default function DiagnosticsCard({ panelId, height = "18rem" }) {
    const timeAgo = new TimeAgo("en-GB");

    const diagnostics = useApiPoller({
        polling: true,
        url: `/container/${panelId}/dish/diagnostics`,
        interval: 5000,
    });

    const status = useApiPoller({
        polling: true,
        url: `/container/${panelId}/dish/status`,
        interval: 5000,
    });

    console.log(status);

    return (
        <BugCard>
            <CardHeader title={"Diagnostics"} />
            <CardContent
                sx={{
                    padding: 1,
                    "&.MuiCardContent-root:last-child": {
                        paddingBottom: 0,
                    },
                    height,
                }}
            >
                <BugDetailsCard
                    width="14rem"
                    items={[
                        { name: "Hardware Version", value: diagnostics?.data?.hardwareVersion || "Unknown" },
                        { name: "Hardware Dish ID", value: diagnostics?.data?.id || "Unknown" },
                        { name: "Location", value: diagnostics?.data?.location.enabled ? "Enabled" : "Disabled" },
                        { name: "Software Version", value: status?.data?.deviceInfo.softwareVersion || "Unknown" },
                        {
                            name: "Uptime",
                            value: status?.data?.deviceState.uptimeS
                                ? timeAgo.format(Date.now() - status?.data?.deviceState.uptimeS * 1000)
                                : "Unknown",
                        },
                    ]}
                />
            </CardContent>
        </BugCard>
    );
}
