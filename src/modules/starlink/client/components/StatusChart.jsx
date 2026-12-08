import BugCard from "@core/BugCard";
import { CardContent, CardHeader } from "@mui/material";
import BugChart from "@core/BugChart";

export default function StatusChart({ panelId }) {
    return (
        <BugCard>
            <CardHeader title={"Performance History"} />
            <CardContent
                sx={{
                    padding: 1,
                    "&.MuiCardContent-root:last-child": {
                        paddingBottom: 0,
                    },
                }}
            >
                <BugChart url={`/container/${panelId}/dish/status`} keys={["downlinkThroughputBps","uplinkThroughputBps","popPingLatencyMs"]} />
            </CardContent>
        </BugCard>
    );
}
