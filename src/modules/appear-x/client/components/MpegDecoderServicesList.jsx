import BugApiSwitch from "@core/BugApiSwitch";
import BugApiTable from "@core/BugApiTable";
import BugNoData from "@core/BugNoData";
import { useInterval } from "@hooks/Interval";
import LinearScaleIcon from "@mui/icons-material/LinearScale";
import { Box, Typography } from "@mui/material";
import { useState } from "react";

function DecoderThumbnail({ panelId, thumbnail, thumbnailTime }) {
    const [unavailable, setUnavailable] = useState(false);

    return (
        <>
            <Box
                component="img"
                src={`/container/${panelId}/thumb/${thumbnail.slot}/${thumbnail.connectorIndex}?${thumbnailTime}`}
                alt={`${thumbnail.slotPort || "Decoder output"} thumbnail`}
                onLoad={() => setUnavailable(false)}
                onError={() => setUnavailable(true)}
                sx={{ width: "80px", display: unavailable ? "none" : "block" }}
            />
            {unavailable && <Typography variant="body2">Thumbnail unavailable</Typography>}
        </>
    );
}

export default function MpegDecoderServicesList({ panelId }) {
    const [thumbnailTime, setThumbnailTime] = useState(Date.now);
    useInterval(() => setThumbnailTime(Date.now()), 5000);

    return (
        <BugApiTable
            apiUrl={`/container/${panelId}/mpegdecoderservice`}
            refreshInterval={5000}
            rowHeight="68px"
            noData={<BugNoData title="No IP inputs found" showConfigButton={false} />}
            columns={[
                {
                    width: "112px",
                    minWidth: "112px",
                    hideWidth: 302,
                    content: (item) =>
                        item.thumbnail && (
                            <DecoderThumbnail
                                panelId={panelId}
                                thumbnail={item.thumbnail}
                                thumbnailTime={thumbnailTime}
                            />
                        ),
                },
                {
                    noPadding: true,
                    width: 70,
                    content: (item) => (
                        <BugApiSwitch checked={item.enabled === true} disabled onChange={() => undefined} />
                    ),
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
                            {item.autoFirst && (
                                <Typography variant="body2" color="text.secondary">
                                    Auto First
                                </Typography>
                            )}
                        </>
                    ),
                },
                {
                    minWidth: "6rem",
                    hideWidth: 1334,
                    width: "6rem",
                    noWrap: true,
                    title: "Slot/port",
                    content: (item) => item.outputs.map((output) => <Box key={output.id}>{output.slotPort || ""}</Box>),
                },
                {
                    title: "Addresses",
                    minWidth: "180px",
                    content: (item) =>
                        item.addressesInternal ? (
                            <Box>Internal</Box>
                        ) : (
                            <>
                                {item.addresses.map((address, index) => (
                                    <Box
                                        key={`${address.interfaceId}-${address.address}-${address.port}-${
                                            // biome-ignore lint/suspicious/noArrayIndexKey: no other id
                                            index
                                        }`}
                                    >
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
                                        <Box>{output.label || "Decoder output"}</Box>
                                        {output.enabled !== true && (
                                            <Typography variant="body2" color="text.secondary">
                                                {output.enabled === false ? "Disabled" : "State unknown"}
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
