import BugCard from "@core/BugCard";
import { CardContent, CardHeader } from "@mui/material";
import BugTrafficChart from "@core/BugTrafficChart";

export default function StatsChart({ panelId }) {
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
                <BugTrafficChart url={`/container/${panelId}/dish/stats`} />
            </CardContent>
        </BugCard>
    );
}
