import BugApiTable from "@core/BugApiTable";
import BugStatusLabel from "@core/BugStatusLabel";
import SouthIcon from "@mui/icons-material/South";
import NorthIcon from "@mui/icons-material/North";
import TimeAgo from "javascript-time-ago";
import formatData from "./../utils/formatData";
import { useState } from "react";
import { Box, ButtonGroup, Button, Stack } from "@mui/material";

export default function DevicesTable({ panelId }) {
    const timeAgo = new TimeAgo("en-GB");

    const [span, setSpan] = useState(1 * 60000);

    return (
        <>
            <Stack
                direction="row"
                spacing={2}
                sx={{
                    padding: 1,
                    justifyContent: "flex-end",
                    alignItems: "flex-start",
                }}
            >
                <ButtonGroup variant="outlined" aria-label="Basic button group">
                    <Button
                        color="secondary"
                        onClick={() => {
                            setSpan(1 * 60000);
                        }}
                        variant={span === 1 * 60000 ? "contained" : "outlined"}
                    >
                        60s
                    </Button>
                    <Button
                        color="secondary"
                        onClick={() => {
                            setSpan(15 * 60000);
                        }}
                        variant={span === 15 * 60000 ? "contained" : "outlined"}
                    >
                        15m
                    </Button>
                    <Button
                        color="secondary"
                        onClick={() => {
                            setSpan(60 * 60000);
                        }}
                        variant={span === 60 * 60000 ? "contained" : "outlined"}
                    >
                        1h
                    </Button>
                    <Button
                        color="secondary"
                        onClick={() => {
                            setSpan(360 * 60000);
                        }}
                        variant={span === 360 * 60000 ? "contained" : "outlined"}
                    >
                        6h
                    </Button>
                    <Button
                        color="secondary"
                        onClick={() => {
                            setSpan(1440 * 60000);
                        }}
                        variant={span === 1440 * 60000 ? "contained" : "outlined"}
                    >
                        1d
                    </Button>
                </ButtonGroup>
            </Stack>

            <BugApiTable
                refreshInterval={2000}
                columns={[
                    {
                        title: "Name",
                        field: "comment",
                        sortable: true,
                        content: (item) => {
                            return (
                                <>
                                    <Box>{item.comment}</Box>
                                    <BugStatusLabel
                                        sx={{
                                            color: item.type === "panel" ? "text.primary" : "text.secondary",
                                        }}
                                    >
                                        {item["address"] || item["active-address"]}
                                    </BugStatusLabel>
                                </>
                            );
                        },
                    },
                    {
                        title: "MAC Address",
                        field: "mac-address",
                        sortable: false,
                        content: (item) => {
                            return (
                                <BugStatusLabel
                                    sx={{
                                        color: "text.secondary",
                                    }}
                                >
                                    {item["mac-address"]}
                                </BugStatusLabel>
                            );
                        },
                    },
                    {
                        title: "Current Rate",
                        field: "latestDownloadBytes",
                        sortable: true,
                        content: (item) => {
                            return (
                                <>
                                    <Box
                                        sx={{
                                            display: "flex",
                                            flexDirection: "row",
                                            width: "100%",
                                            alignItems: "center",
                                            color: "#337ab7",
                                        }}
                                    >
                                        <SouthIcon sx={{ marginRight: 1 }} fontSize={"small"} />

                                        {formatData(item.latestDownloadBytes, true)}
                                    </Box>
                                    <Box
                                        sx={{
                                            display: "flex",
                                            flexDirection: "row",
                                            width: "100%",
                                            alignItems: "center",
                                            color: "#b52424",
                                        }}
                                    >
                                        <NorthIcon sx={{ marginRight: 1 }} fontSize={"small"} />

                                        {formatData(item.latestUploadBytes, true)}
                                    </Box>
                                </>
                            );
                        },
                    },
                    {
                        title: "Traffic Volume",
                        field: "totalBytes",
                        sortable: true,
                        content: (item) => {
                            return (
                                <>
                                    <Box
                                        sx={{
                                            display: "flex",
                                            flexDirection: "row",
                                            width: "100%",
                                            alignItems: "center",
                                            color: "#337ab7",
                                        }}
                                    >
                                        <SouthIcon sx={{ marginRight: 1 }} fontSize={"small"} />

                                        {formatData(item.downloadBytes)}
                                    </Box>
                                    <Box
                                        sx={{
                                            display: "flex",
                                            flexDirection: "row",
                                            width: "100%",
                                            alignItems: "center",
                                            color: "#b52424",
                                        }}
                                    >
                                        <NorthIcon sx={{ marginRight: 1 }} fontSize={"small"} />
                                        {formatData(item.uploadBytes)}
                                    </Box>
                                </>
                            );
                        },
                    },
                    {
                        title: "Flows",
                        field: "flowCount",
                        sortable: true,
                        content: (item) => {
                            return (
                                <BugStatusLabel
                                    sx={{
                                        color: "text.secondary",
                                    }}
                                >
                                    {item.flowCount || 0}
                                </BugStatusLabel>
                            );
                        },
                    },
                    {
                        title: "Last Seen",
                        field: "last-seen",
                        sortable: true,
                        content: (item) => {
                            return (
                                <BugStatusLabel
                                    sx={{
                                        color: "text.secondary",
                                    }}
                                >
                                    {timeAgo.format(Date.now() - item["last-seen"] * 1000)}
                                </BugStatusLabel>
                            );
                        },
                    },
                ]}
                apiUrl={`/container/${panelId}/devices/${Date.now() - span}/${Date.now()}`}
                defaultSortDirection="asc"
                defaultSortIndex={3}
                hideHeader={false}
                rowHeight="48px"
                sortable
            />
        </>
    );
}
