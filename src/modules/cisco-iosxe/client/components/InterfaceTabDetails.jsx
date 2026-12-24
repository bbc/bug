import BugDetailsTable from "@core/BugDetailsTable";
import BugLoading from "@core/BugLoading";
import BugNoData from "@core/BugNoData";
import { useApiPoller } from "@hooks/ApiPoller";
import { Grid } from "@mui/material";

export default function InterfaceTabDetails({ panelId, interfaceId }) {
    const iface = useApiPoller({
        url: `/container/${panelId}/interface/details?interfaceId=${encodeURIComponent(interfaceId)}`,
        interval: 5000,
    });

    if (iface.status === "idle" || iface.status === "loading") {
        return <BugLoading height="30vh" />;
    }
    if (iface.status === "success" && !iface.data) {
        return <BugNoData title="Interface not found" showConfigButton={false} />;
    }

    return (
        <Grid size={{ xs: 12 }}>
            <BugDetailsTable
                items={[
                    { name: "Name", value: iface.data?.interfaceId },
                    { name: "Description", value: iface.data?.description },
                    { name: "Interface Index", value: iface.data?.interfaceIndex },
                    { name: "TX Rate", value: iface.data?.["tx-rate-text"] },
                    { name: "RX Rate", value: iface.data?.["rx-rate-text"] },

                    { name: "Auto Negotiation", value: iface.data?.["auto-negotiation"] ? "yes" : "no" },
                    { name: "Admin State", value: iface.data?.["admin-status"] },
                    { name: "Operational State", value: iface.data?.["oper-status"] },

                    { name: "Admin Speed", value: iface.data?.["admin-speed"] },
                    { name: "Auto Negotiation", value: iface.data?.["auto-negotiate"] ? "yes" : "no" },
                    { name: "Untagged VLAN", value: iface.data?.["untagged-vlan"] },
                    {
                        name: "Tagged VLANs",
                        value: Array.isArray(iface.data?.["tagged-vlans"])
                            ? iface.data["tagged-vlans"].join(", ")
                            : iface.data?.["tagged-vlans"],
                    },
                ]}
            />
        </Grid>
    );
}
