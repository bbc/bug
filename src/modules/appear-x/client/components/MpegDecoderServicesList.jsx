import BugApiTable from "@core/BugApiTable";
import BugNoData from "@core/BugNoData";
import LinearScaleIcon from "@mui/icons-material/LinearScale";
import { Box, Typography } from "@mui/material";

export default function MpegDecoderServicesList({ panelId }) {
    return (
        <BugApiTable
            apiUrl={`/container/${panelId}/mpegdecoderservice`}
            refreshInterval={5000}
            rowHeight="68px"
            noData={<BugNoData title="No IP inputs found" showConfigButton={false} />}
            columns={[
                {
                    title: "State",
                    content: (item) => item.enabled === true ? "Enabled" : item.enabled === false ? "Disabled" : "Unknown",
                },
                {
                    title: "Name",
                    minWidth: "140px",
                    content: (item) => (
                        <>
                            <Box>{item.label || "Unnamed input"}</Box>
                            {item.serviceNames.map((name) => (
                                <Typography key={name} variant="body2" color="text.secondary">
                                    {name}
                                </Typography>
                            ))}
                        </>
                    ),
                },
                {
                    title: "Addresses",
                    minWidth: "180px",
                    content: (item) => (
                        <>
                            {item.addresses.map((address, index) => (
                                <Box key={`${address.interfaceId}-${address.address}-${address.port}-${index}`}>
                                    {address.address}:{address.port}
                                </Box>
                            ))}
                            {!item.addressesKnown && <Box>Unavailable; see Appear UI</Box>}
                        </>
                    ),
                },
                {
                    title: "Outputs",
                    minWidth: "180px",
                    content: (item) => (
                        <>
                            {item.outputs.map((output) => (
                                <Box key={output.id} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                    <LinearScaleIcon sx={{ color: "primary.main", fontSize: "1.2rem" }} />
                                    <Box>
                                        <Box>{output.slotPort || "Output unavailable; see Appear UI"}</Box>
                                        {(output.label || output.enabled !== true) && (
                                            <Typography variant="body2" color="text.secondary">
                                                {[output.label, output.enabled === false ? "Disabled" : output.enabled !== true ? "State unknown" : null]
                                                    .filter(Boolean).join(" - ")}
                                            </Typography>
                                        )}
                                    </Box>
                                </Box>
                            ))}
                            {!item.outputsKnown && <Box>Unavailable; see Appear UI</Box>}
                            {item.outputsKnown && item.outputs.length === 0 && <Box>No matching decoders</Box>}
                        </>
                    ),
                },
            ]}
        />
    );
}
