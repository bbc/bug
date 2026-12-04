import BugCard from "@core/BugCard";
import { useApiPoller } from "@hooks/ApiPoller";
import { CardContent, CardHeader, Grid } from "@mui/material";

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
            ></CardContent>
        </BugCard>
    );
}
