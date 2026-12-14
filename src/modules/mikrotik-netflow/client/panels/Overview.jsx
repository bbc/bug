import { useState } from "react";
import { Grid, ButtonGroup, Button, Stack } from "@mui/material";
import useAsyncEffect from "use-async-effect";
import AxiosGet from "@utils/AxiosGet";
import Sankey from "../components/Sankey";

export default function Overview({ panelId }) {
    const [span, setSpan] = useState(1 * 60000);
    const [direction, setDirection] = useState("download");
    const [data, setData] = useState();

    const url = `/container/${panelId}/sankey`;

    useAsyncEffect(async () => {
        if (url) {
            const [baseUrl, query] = url.split("?", 2);
            const rangedUrl = `${baseUrl}/${direction}/${Date.now() - span}/${Date.now()}${query ? `?${query}` : ""}`;
            const fetchedData = await AxiosGet(rangedUrl);
            setData(fetchedData);
        }
    }, [url, span, direction]);

    return (
        <>
            <Stack
                direction="row"
                spacing={2}
                sx={{
                    padding: 1,
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                }}
            >
                <ButtonGroup variant="outlined" aria-label="Basic button group">
                    <Button
                        color="secondary"

                        onClick={() => {
                            setDirection("upload");
                        }}
                        variant={direction === "upload" ? "contained" : "outlined"}
                    >
                        Upload
                    </Button>
                    <Button
                        color="secondary"

                        onClick={() => {
                            setDirection("download");
                        }}
                        variant={direction === "download" ? "contained" : "outlined"}
                    >
                        Download
                    </Button>
                </ButtonGroup>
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
            <Grid size={{ xs: 12 }} sx={{ padding: 2 }}>
                <Sankey height={700} data={data} />
            </Grid>
        </>
    );
}
