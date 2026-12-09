import BugCard from "@core/BugCard";
import { useApiPoller } from "@hooks/ApiPoller";
import { CardContent, CardHeader } from "@mui/material";
import BugDetailsCard from "@core/BugDetailsCard";

export default function DiagnosticsCard({ panelId, height = "18rem" }) {
    const diagnostics = useApiPoller({
        polling: true,
        url: `/container/${panelId}/dish/diagnostics`,
        interval: 5000,
    });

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
                        { name: "Hardware Version", value: diagnostics?.data?.hardwareVersion || "unknown" },
                        { name: "Hardware Dish ID", value: diagnostics?.data?.id || "unknown" },
                        { name: "Location", value: diagnostics?.data?.location.enabled ? "Enabled" : "Disabled" },
                    ]}
                />
            </CardContent>
        </BugCard>
    );
}
